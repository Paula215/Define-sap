-- ============================================================================
-- Fase 3: citas, sincronización con Google Calendar y recordatorios.
--
-- La base decide QUÉ hay que hacer; la Edge Function `procesar-citas` lo hace:
--   · Un trigger genera, mueve o cancela los recordatorios de cada cita.
--   · Otro marca la cita como pendiente de sincronizar con Google Calendar.
--   · Un cron llama a la Edge Function cada 5 minutos para enviar y reintentar.
--
-- Sin credenciales configuradas nada falla: las citas funcionan igual y lo
-- pendiente queda en cola, visible en pantalla.
-- ============================================================================

-- ------------------------------------------------------- columnas de citas --
alter table public.citas
  -- Para quien reserva sin tener ficha todavía. Con ficha manda el teléfono de
  -- la ficha, que es el que se corrige si está mal.
  add column clienta_telefono text,
  add column gcal_estado text not null default 'pendiente'
    check (gcal_estado in ('pendiente', 'sincronizado', 'error')),
  add column gcal_error text;

create index citas_gcal_pendientes_idx on public.citas (gcal_estado)
  where gcal_estado <> 'sincronizado';

-- 'enviando' evita que dos ejecuciones simultáneas manden el mismo mensaje.
alter table public.recordatorios
  drop constraint recordatorios_estado_check,
  add constraint recordatorios_estado_check
    check (estado in ('pendiente', 'enviando', 'enviado', 'fallido', 'cancelado')),
  add column enviado_at timestamptz;

-- ------------------------------------------------- ¿hay que sincronizar? ----
create or replace function public.preparar_cita()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- El nombre es una copia de la ficha, igual que en los comprobantes.
  if new.clienta_id is not null
     and (tg_op = 'INSERT' or new.clienta_id is distinct from old.clienta_id) then
    select trim(nombre || ' ' || apellido) into new.clienta_nombre
      from public.clientas where id = new.clienta_id;
  end if;

  if nullif(trim(coalesce(new.clienta_nombre, '')), '') is null then
    raise exception 'Indica el nombre de la clienta';
  end if;

  if tg_op = 'INSERT'
     or (new.fecha, new.hora, new.duracion_min, new.servicio, new.clienta_nombre,
         new.clienta_telefono, new.estado = 'cancelada')
        is distinct from
        (old.fecha, old.hora, old.duracion_min, old.servicio, old.clienta_nombre,
         old.clienta_telefono, old.estado = 'cancelada') then
    new.gcal_estado := 'pendiente';
    new.gcal_error := null;
  end if;

  return new;
end;
$$;

create trigger preparar_cita
  before insert or update on public.citas
  for each row execute function public.preparar_cita();

-- ----------------------------------------------- recordatorios de la cita --
create or replace function public.programar_recordatorios()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_inicio   timestamptz := (new.fecha + new.hora) at time zone 'America/Lima';
  v_vigente  boolean := new.estado in ('agendada', 'confirmada') and new.recordatorios_activos;
  v_movida   boolean;
  v_reactiva boolean;
  r          record;
begin
  if tg_op = 'INSERT' then
    v_movida := true;
    v_reactiva := false;
  else
    v_movida := (new.fecha, new.hora) is distinct from (old.fecha, old.hora);
    v_reactiva := v_vigente
      and not (old.estado in ('agendada', 'confirmada') and old.recordatorios_activos);
    -- Marcarla confirmada o corregir las notas no toca los recordatorios.
    if v_vigente and not v_movida and not v_reactiva then
      return null;
    end if;
  end if;

  if not v_vigente or v_inicio <= now() then
    update public.recordatorios set estado = 'cancelado'
     where cita_id = new.id and estado in ('pendiente', 'fallido');
    return null;
  end if;

  for r in
    select * from (values
      ('confirmacion', now()),
      ('24h', v_inicio - interval '24 hours'),
      ('3h',  v_inicio - interval '3 hours')
    ) as t(tipo, cuando)
  loop
    if r.tipo <> 'confirmacion' and r.cuando <= now() then
      -- Ya pasó su momento: no se programa.
      update public.recordatorios set estado = 'cancelado'
       where cita_id = new.id and tipo = r.tipo and estado in ('pendiente', 'fallido');
    else
      -- Al cambiar la fecha se vuelve a avisar, incluso si ya se había enviado:
      -- la clienta tiene el horario anterior. Al solo reactivar, no se repite
      -- lo que ya recibió.
      insert into public.recordatorios as rec (cita_id, tipo, programado_para)
      values (new.id, r.tipo, r.cuando)
      on conflict (cita_id, tipo) do update
        set programado_para = excluded.programado_para,
            estado = 'pendiente', error = null, wa_message_id = null, enviado_at = null
        where v_movida or rec.estado <> 'enviado';
    end if;
  end loop;

  return null;
end;
$$;

create trigger programar_recordatorios
  after insert or update on public.citas
  for each row execute function public.programar_recordatorios();

-- ------------------------------------------------- cola para el enviador ----
-- Entrega los recordatorios que ya tocan y los marca 'enviando' en el mismo
-- paso. Solo la usa la Edge Function (service_role).
create or replace function public.tomar_recordatorios(p_limite integer default 20)
returns table (
  id uuid, tipo text, clienta_nombre text, telefono text,
  servicio text, fecha date, hora time
)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Un envío que se cortó a la mitad: no se sabe si el mensaje salió, así que
  -- no se repite solo; queda como fallido para que recepción decida.
  update public.recordatorios r
     set estado = 'fallido',
         error = 'El envío se interrumpió y no se sabe si el mensaje salió. Verifica en WhatsApp antes de reintentar.'
   where r.estado = 'enviando' and r.updated_at < now() - interval '10 minutes';

  -- Si el envío estuvo detenido, un aviso a destiempo confunde más que ayuda:
  -- nada después de la hora de la cita, y no el de 24 h cuando ya toca el de 3 h.
  update public.recordatorios r
     set estado = 'cancelado', error = 'No se envió a tiempo.'
    from public.citas c
   where c.id = r.cita_id and r.estado = 'pendiente' and r.programado_para <= now()
     and (c.fecha + c.hora) at time zone 'America/Lima'
         <= now() + case when r.tipo = '24h' then interval '3 hours' else interval '0' end;

  return query
  with tomados as (
    select r.id from public.recordatorios r
     where r.estado = 'pendiente' and r.programado_para <= now()
     order by r.programado_para
     limit p_limite
     for update skip locked
  ), marcados as (
    update public.recordatorios r set estado = 'enviando', error = null
      from tomados t where r.id = t.id
    returning r.id, r.tipo, r.cita_id
  )
  select m.id, m.tipo,
         coalesce(cl.nombre, c.clienta_nombre),
         coalesce(nullif(trim(cl.telefono), ''), c.clienta_telefono),
         c.servicio, c.fecha, c.hora
    from marcados m
    join public.citas c on c.id = m.cita_id
    left join public.clientas cl on cl.id = c.clienta_id;
end;
$$;

revoke execute on function public.tomar_recordatorios(integer) from public, anon, authenticated;
grant execute on function public.tomar_recordatorios(integer) to service_role;

-- ------------------------------------------------------------------- cron ----
-- La URL y la clave viven en Vault, no aquí. Mientras no existan, el cron no
-- hace nada. Cómo cargarlas: README, "Citas, Google Calendar y WhatsApp".
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.invocar_procesar_citas()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url   text;
  v_clave text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'procesar_citas_url';
  select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_clave is null then
    return;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_clave),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

revoke execute on function public.invocar_procesar_citas() from public, anon, authenticated;

select cron.schedule('procesar-citas', '*/5 * * * *', 'select public.invocar_procesar_citas()');

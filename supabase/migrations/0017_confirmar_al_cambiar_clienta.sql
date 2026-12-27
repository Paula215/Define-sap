-- ============================================================================
-- Cambiar la clienta de una cita sin mover la hora también vuelve a avisar.
--
-- Hasta 0014 solo contaba el horario: si la confirmación ya se había enviado a
-- la clienta anterior, la nueva no la recibía. Tampoco se reenviaba al corregir
-- un celular mal escrito.
--
-- No se reenvía si es la misma persona a la que se le creó la ficha después de
-- reservar: el celular no cambia.
-- ============================================================================

-- Celular al que se avisa: el de la ficha o, si no tiene, el anotado en la cita.
-- Son sus últimos 9 dígitos, para que «+51 987 654 321» y «987654321» coincidan.
create or replace function public.celular_de_cita(p_cita public.citas)
returns text
language sql
stable
set search_path = public
as $$
  select nullif(right(regexp_replace(
    coalesce(
      (select nullif(trim(telefono), '') from public.clientas where id = p_cita.clienta_id),
      p_cita.clienta_telefono, ''),
    '\D', '', 'g'), 9), '');
$$;

revoke execute on function public.celular_de_cita(public.citas) from public, anon;
grant execute on function public.celular_de_cita(public.citas) to authenticated, service_role;

create or replace function public.programar_recordatorios()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_inicio   timestamptz := (new.fecha + new.hora) at time zone 'America/Lima';
  v_vigente  boolean := new.estado in ('agendada', 'confirmada') and new.recordatorios_activos;
  v_avisar   boolean;  -- cambió el horario o la destinataria
  v_reactiva boolean;
  r          record;
begin
  if tg_op = 'INSERT' then
    v_avisar := true;
    v_reactiva := false;
  else
    v_avisar := (new.fecha, new.hora) is distinct from (old.fecha, old.hora)
      or new.clienta_id <> old.clienta_id
      or public.celular_de_cita(new) is distinct from public.celular_de_cita(old);
    v_reactiva := v_vigente
      and not (old.estado in ('agendada', 'confirmada') and old.recordatorios_activos);
    -- Marcarla confirmada o corregir las notas no toca los recordatorios.
    if v_vigente and not v_avisar and not v_reactiva then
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
      -- Al cambiar el horario o la clienta se vuelve a avisar, incluso si ya se
      -- había enviado: quien viene tiene otro horario o no recibió nada. Al
      -- solo reactivar, no se repite lo que ya recibió.
      insert into public.recordatorios as rec (cita_id, tipo, programado_para)
      values (new.id, r.tipo, r.cuando)
      on conflict (cita_id, tipo) do update
        set programado_para = excluded.programado_para,
            estado = 'pendiente', error = null, wa_message_id = null, enviado_at = null
        where v_avisar or rec.estado <> 'enviado';
    end if;
  end loop;

  return null;
end;
$$;

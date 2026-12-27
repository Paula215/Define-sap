-- ============================================================================
-- Fase 4: paquetes de sesiones e inventario de insumos.
--
-- Igual que con los correlativos, los contadores (sesiones usadas, stock) los
-- lleva la base: dos personas registrando a la vez no pueden descuadrarlos.
-- ============================================================================

-- --------------------------------------------------------------- paquetes ----
-- Un paquete es dinero ya cobrado: no se va en cascada con la clienta (0013).
alter table public.paquetes
  drop constraint paquetes_clienta_id_fkey,
  add constraint paquetes_clienta_id_fkey
    foreign key (clienta_id) references public.clientas (id) on delete restrict;

-- El estado siempre se deduce de las sesiones y del vencimiento.
create or replace function public.calcular_estado_paquete()
returns trigger
language plpgsql
as $$
begin
  new.estado := case
    when new.sesiones_usadas >= new.sesiones_total then 'agotado'
    when new.vencimiento < (now() at time zone 'America/Lima')::date then 'vencido'
    else 'activo'
  end;
  return new;
end;
$$;

create trigger calcular_estado_paquete
  before insert or update on public.paquetes
  for each row execute function public.calcular_estado_paquete();

-- Registrar un consumo descuenta la sesión; borrarlo la devuelve.
create or replace function public.descontar_sesion()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_paquete public.paquetes;
begin
  if tg_op = 'DELETE' then
    -- Si se borra el paquete entero ya no hay fila que actualizar.
    update public.paquetes set sesiones_usadas = greatest(sesiones_usadas - 1, 0)
     where id = old.paquete_id;
    return old;
  end if;

  select * into v_paquete from public.paquetes where id = new.paquete_id for update;
  if v_paquete.id is null then
    raise exception 'El paquete indicado no existe';
  end if;
  if v_paquete.sesiones_usadas >= v_paquete.sesiones_total then
    raise exception 'El paquete ya no tiene sesiones disponibles';
  end if;
  if v_paquete.vencimiento < new.fecha then
    raise exception 'El paquete venció el %', to_char(v_paquete.vencimiento, 'DD/MM/YYYY');
  end if;

  update public.paquetes set sesiones_usadas = sesiones_usadas + 1 where id = v_paquete.id;
  return new;
end;
$$;

create trigger descontar_sesion_alta
  before insert on public.paquete_consumos
  for each row execute function public.descontar_sesion();
create trigger descontar_sesion_baja
  after delete on public.paquete_consumos
  for each row execute function public.descontar_sesion();

-- Los que vencen sin que nadie los toque se marcan cada madrugada (00:10 Lima).
select cron.schedule('vencer-paquetes', '10 5 * * *', $$
  update public.paquetes set estado = 'vencido'
   where estado = 'activo' and vencimiento < (now() at time zone 'America/Lima')::date
$$);

-- -------------------------------------------------------------- inventario ----
alter table public.insumos
  add column activo boolean not null default true,
  add constraint insumos_stock_no_negativo check (stock >= 0);

-- El kardex no se borra: un insumo que ya no se usa se archiva.
alter table public.movimientos_insumo
  add column stock_resultante numeric(10,2),
  add column usuario_id uuid references public.perfiles (id) on delete set null,
  drop constraint movimientos_insumo_insumo_id_fkey,
  add constraint movimientos_insumo_insumo_id_fkey
    foreign key (insumo_id) references public.insumos (id) on delete restrict;

-- El stock solo cambia con registrar_movimiento: así siempre cuadra con el
-- historial. La app puede editar el resto de la ficha del insumo.
revoke insert, update, delete, truncate on public.movimientos_insumo from anon, authenticated;
revoke insert, update, delete, truncate on public.insumos from anon, authenticated;
grant insert (nombre, categoria, unidad, stock_minimo) on public.insumos to authenticated;
grant update (nombre, categoria, unidad, stock_minimo, activo) on public.insumos to authenticated;

-- En 'ajuste', p_cantidad es lo que se contó; se guarda la diferencia.
create or replace function public.registrar_movimiento(
  p_insumo_id   uuid,
  p_tipo        text,
  p_cantidad    numeric,
  p_motivo      text default null,
  p_lote        text default null,
  p_vencimiento date default null
)
returns public.insumos
language plpgsql
security definer
set search_path = public
as $$
declare
  v_insumo   public.insumos;
  v_cantidad numeric(10,2) := round(p_cantidad, 2);
  v_cambio   numeric(10,2);
begin
  if not public.es_staff_activo() then
    raise exception 'No tiene permiso para mover el inventario';
  end if;
  if p_tipo is null or p_tipo not in ('entrada', 'salida', 'ajuste') then
    raise exception 'Tipo de movimiento inválido';
  end if;
  if v_cantidad is null or v_cantidad < 0 or (v_cantidad = 0 and p_tipo <> 'ajuste') then
    raise exception 'La cantidad debe ser mayor a cero';
  end if;

  select * into v_insumo from public.insumos where id = p_insumo_id for update;
  if v_insumo.id is null then
    raise exception 'El insumo indicado no existe';
  end if;

  v_cambio := case p_tipo
    when 'entrada' then v_cantidad
    when 'salida' then -v_cantidad
    else v_cantidad - v_insumo.stock
  end;

  if v_insumo.stock + v_cambio < 0 then
    raise exception 'Solo quedan % % de %', v_insumo.stock, v_insumo.unidad, v_insumo.nombre;
  end if;
  if v_cambio = 0 then
    raise exception 'El conteo coincide con el stock: no hay nada que ajustar';
  end if;

  update public.insumos set stock = stock + v_cambio where id = v_insumo.id
  returning * into v_insumo;

  insert into public.movimientos_insumo (
    insumo_id, tipo, cantidad, motivo, lote, vencimiento, stock_resultante, usuario_id
  ) values (
    v_insumo.id, p_tipo,
    case when p_tipo = 'ajuste' then v_cambio else v_cantidad end,
    nullif(trim(coalesce(p_motivo, '')), ''),
    nullif(trim(coalesce(p_lote, '')), ''),
    p_vencimiento, v_insumo.stock, auth.uid()
  );

  return v_insumo;
end;
$$;

revoke execute on function public.registrar_movimiento(uuid, text, numeric, text, text, date) from public, anon;
grant execute on function public.registrar_movimiento(uuid, text, numeric, text, text, date) to authenticated;

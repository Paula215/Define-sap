-- ============================================================================
-- El DNI de la clienta consta en el comprobante.
--
-- Igual que clienta_nombre, es una copia tomada al emitir: si luego se corrige
-- la ficha, los comprobantes ya emitidos no cambian. Queda en null para
-- "Cliente varios", para las clientas sin DNI registrado y para las ventas
-- anteriores a esta migración.
--
-- registrar_venta lo lee de la ficha; el navegador no lo envía.
-- ============================================================================

alter table public.ventas
  add column clienta_dni text check (clienta_dni ~ '^[0-9]{8}$');

comment on column public.ventas.clienta_dni is
  'DNI de la clienta al momento de emitir. Copia de clientas.dni.';

create or replace function public.registrar_venta(
  p_venta jsonb,
  p_items jsonb
)
returns public.ventas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_config          public.config_negocio;
  v_tipo            text;
  v_serie           text;
  v_numero          integer;
  v_estado_sunat    text;
  v_subtotal        numeric(10,2) := 0;
  v_descuento       numeric(10,2);
  v_adelanto        numeric(10,2);
  v_total           numeric(10,2);
  v_saldo           numeric(10,2);
  v_clienta_id      uuid;
  v_clienta_nombre  text;
  v_clienta_dni     text;
  v_venta           public.ventas;
  v_item            jsonb;
  v_cantidad        integer;
  v_precio          numeric(10,2);
begin
  if not public.es_staff_activo() then
    raise exception 'No tiene permiso para registrar ventas';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe tener al menos un servicio';
  end if;

  v_tipo := p_venta ->> 'tipo_comprobante';
  if v_tipo is null or v_tipo not in ('electronica', 'interna') then
    raise exception 'Tipo de comprobante inválido: %', coalesce(v_tipo, '(vacío)');
  end if;

  -- Suma de los ítems calculada en el servidor.
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_cantidad := coalesce((v_item ->> 'cantidad')::integer, 1);
    v_precio := coalesce((v_item ->> 'precio')::numeric, 0);

    if v_cantidad <= 0 then
      raise exception 'La cantidad debe ser mayor a cero';
    end if;
    if v_precio < 0 then
      raise exception 'El precio no puede ser negativo';
    end if;

    v_subtotal := v_subtotal + round(v_precio * v_cantidad, 2);
  end loop;

  v_descuento := round(coalesce((p_venta ->> 'descuento')::numeric, 0), 2);

  if v_descuento < 0 then
    raise exception 'El descuento no puede ser negativo';
  end if;
  if v_descuento > v_subtotal then
    raise exception 'El descuento (S/ %) no puede superar el subtotal (S/ %)', v_descuento, v_subtotal;
  end if;

  v_total := v_subtotal - v_descuento;

  -- El estudio cobra al contado: sin un 'adelanto' explícito la venta queda
  -- pagada por completo y el saldo en cero. Se sigue aceptando un monto
  -- parcial si algún día hiciera falta, pero ya no es el caso por defecto.
  if p_venta ? 'adelanto' and p_venta ->> 'adelanto' is not null then
    v_adelanto := round((p_venta ->> 'adelanto')::numeric, 2);
    if v_adelanto < 0 then
      raise exception 'El monto pagado no puede ser negativo';
    end if;
    if v_adelanto > v_total then
      raise exception 'El monto pagado (S/ %) no puede superar el total (S/ %)', v_adelanto, v_total;
    end if;
  else
    v_adelanto := v_total;
  end if;

  v_saldo := v_total - v_adelanto;

  -- Bloquea la fila única de configuración: dos cajas simultáneas quedan
  -- serializadas y no pueden obtener el mismo número.
  select * into v_config from public.config_negocio for update;
  if v_config.id is null then
    raise exception 'Falta la configuración del negocio';
  end if;

  if v_tipo = 'electronica' then
    v_serie := v_config.serie_boleta;
    v_numero := v_config.correlativo_electronica + 1;
    v_estado_sunat := 'pendiente';
    update public.config_negocio
       set correlativo_electronica = v_numero
     where id = v_config.id;
  else
    v_serie := v_config.serie_interna;
    v_numero := v_config.correlativo_interna + 1;
    v_estado_sunat := 'no_aplica';
    update public.config_negocio
       set correlativo_interna = v_numero
     where id = v_config.id;
  end if;

  -- Snapshot del nombre y el DNI: el comprobante no cambia si luego se edita
  -- la ficha. "Cliente varios" no lleva DNI.
  v_clienta_id := nullif(p_venta ->> 'clienta_id', '')::uuid;
  if v_clienta_id is not null then
    select trim(nombre || ' ' || apellido), dni into v_clienta_nombre, v_clienta_dni
      from public.clientas where id = v_clienta_id;
    if v_clienta_nombre is null then
      raise exception 'La clienta indicada no existe';
    end if;
  else
    v_clienta_nombre := coalesce(nullif(trim(p_venta ->> 'clienta_nombre'), ''), 'Cliente varios');
  end if;

  insert into public.ventas (
    fecha, clienta_id, clienta_nombre, clienta_dni, tipo_comprobante, serie, numero,
    metodo_pago, subtotal, descuento, adelanto, total, saldo,
    estado_sunat, notas, usuario_id
  ) values (
    coalesce((p_venta ->> 'fecha')::timestamptz, now()),
    v_clienta_id,
    v_clienta_nombre,
    v_clienta_dni,
    v_tipo,
    v_serie,
    v_numero,
    p_venta ->> 'metodo_pago',
    v_subtotal, v_descuento, v_adelanto, v_total, v_saldo,
    v_estado_sunat,
    nullif(trim(coalesce(p_venta ->> 'notas', '')), ''),
    auth.uid()
  )
  returning * into v_venta;

  insert into public.venta_items (venta_id, servicio_id, descripcion, precio, cantidad, subtotal)
  select
    v_venta.id,
    nullif(item ->> 'servicio_id', '')::uuid,
    item ->> 'descripcion',
    round((item ->> 'precio')::numeric, 2),
    coalesce((item ->> 'cantidad')::integer, 1),
    round((item ->> 'precio')::numeric * coalesce((item ->> 'cantidad')::integer, 1), 2)
  from jsonb_array_elements(p_items) as item;

  return v_venta;
end;
$$;

revoke execute on function public.registrar_venta(jsonb, jsonb) from public, anon;
grant execute on function public.registrar_venta(jsonb, jsonb) to authenticated;

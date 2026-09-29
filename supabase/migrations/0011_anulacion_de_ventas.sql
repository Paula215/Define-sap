-- ============================================================================
-- Anulación de ventas.
--
-- Un error al registrar se corrige anulando la venta y emitiendo otra: el
-- comprobante anulado conserva su número (la serie no queda con huecos), deja
-- de sumar a los ingresos y guarda quién lo anuló, cuándo y por qué. Nunca se
-- edita ni se borra una venta emitida: el papel entregado debe seguir
-- coincidiendo con lo registrado.
--
-- La evolución que generó la venta se borra al anularla. Para encontrarla,
-- evoluciones.venta_id enlaza cada anotación con su venta; las creadas por
-- 0009/0010 no tienen el enlace y hay que corregirlas a mano desde la ficha.
--
-- Solo se anulan boletas internas. Una boleta electrónica aceptada se da de
-- baja ante SUNAT con una comunicación de baja: eso llega con la Fase 2.
-- ============================================================================

alter table public.ventas
  add column anulada_at       timestamptz,
  add column anulada_por      uuid references public.perfiles (id) on delete set null,
  add column motivo_anulacion text,
  add constraint ventas_anulacion_completa
    check ((anulada_at is null) = (motivo_anulacion is null));

comment on column public.ventas.anulada_at is
  'Momento de la anulación. Una venta anulada no suma a los ingresos.';

alter table public.evoluciones
  add column venta_id uuid references public.ventas (id) on delete set null;

create index evoluciones_venta_idx on public.evoluciones (venta_id);

comment on column public.evoluciones.venta_id is
  'Venta que generó esta anotación. Se usa para borrarla si la venta se anula.';

-- ------------------------------------------------------------ anular_venta --
create or replace function public.anular_venta(p_venta_id uuid, p_motivo text)
returns public.ventas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta  public.ventas;
  v_motivo text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  if not public.es_staff_activo() then
    raise exception 'No tiene permiso para anular ventas';
  end if;

  if v_motivo is null then
    raise exception 'Indica el motivo de la anulación';
  end if;

  -- Bloquea la venta: dos anulaciones simultáneas no pueden pisarse.
  select * into v_venta from public.ventas where id = p_venta_id for update;
  if v_venta.id is null then
    raise exception 'La venta indicada no existe';
  end if;
  if v_venta.anulada_at is not null then
    raise exception 'Esta venta ya fue anulada';
  end if;
  if v_venta.tipo_comprobante = 'electronica' then
    raise exception 'Las boletas electrónicas se anulan con una comunicación de baja ante SUNAT';
  end if;

  update public.ventas
     set anulada_at = now(),
         anulada_por = auth.uid(),
         motivo_anulacion = v_motivo
   where id = p_venta_id
  returning * into v_venta;

  delete from public.evoluciones where venta_id = p_venta_id;

  return v_venta;
end;
$$;

revoke execute on function public.anular_venta(uuid, text) from public, anon;
grant execute on function public.anular_venta(uuid, text) to authenticated;

-- ---------------------------------------------------------- registrar_venta --
-- Igual que en 0010, pero la evolución guarda el enlace a su venta.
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
  v_evolucion       jsonb;
  v_detalle         text;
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

  -- La atención queda en la historia de la clienta, con el total cobrado como
  -- presupuesto. Sin detalle escrito, se anotan los servicios vendidos.
  -- "Cliente varios" no tiene historia.
  if v_clienta_id is not null then
    v_evolucion := coalesce(p_venta -> 'evolucion', '{}'::jsonb);

    v_detalle := nullif(trim(coalesce(v_evolucion ->> 'detalle', '')), '');
    if v_detalle is null then
      select string_agg(
               (item ->> 'descripcion')
                 || case when coalesce((item ->> 'cantidad')::integer, 1) > 1
                         then ' ×' || (item ->> 'cantidad') else '' end,
               ', ' order by orden)
        into v_detalle
        from jsonb_array_elements(p_items) with ordinality as t(item, orden);
    end if;

    insert into public.evoluciones (
      clienta_id, venta_id, fecha, detalle, productos, observaciones, presupuesto
    )
    values (
      v_clienta_id,
      v_venta.id,
      (v_venta.fecha at time zone 'America/Lima')::date,
      v_detalle,
      nullif(trim(coalesce(v_evolucion ->> 'productos', '')), ''),
      nullif(trim(coalesce(v_evolucion ->> 'observaciones', '')), ''),
      v_total
    );
  end if;

  return v_venta;
end;
$$;

revoke execute on function public.registrar_venta(jsonb, jsonb) from public, anon;
grant execute on function public.registrar_venta(jsonb, jsonb) to authenticated;

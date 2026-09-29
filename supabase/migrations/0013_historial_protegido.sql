-- ============================================================================
-- El historial de la clienta no se pierde por error.
--
-- 1. Una clienta con historial o consentimientos no se puede eliminar. Antes,
--    borrarla desde el panel de Supabase se llevaba en cascada toda su
--    historia clínica, y sus fotos quedaban en el bucket sin dueña.
--
-- 2. Anular una venta ya no borra la evolución que generó: el tratamiento se
--    hizo, lo equivocado era el cobro. La evolución sigue enlazada a la venta
--    anulada, y la venta que la corrige (ventas.corrige_venta_id) la toma,
--    con sus fotos, y actualiza el presupuesto. Cada venta anulada se corrige
--    una sola vez.
--
--    Si la venta anulada nunca se corrige (p. ej. se registró dos veces), su
--    evolución queda en la historia y se elimina a mano desde la ficha.
-- ============================================================================

-- ------------------------------------------------ 1. clientas con historial --
alter table public.evoluciones
  drop constraint evoluciones_clienta_id_fkey,
  add constraint evoluciones_clienta_id_fkey
    foreign key (clienta_id) references public.clientas (id) on delete restrict;

alter table public.consentimientos
  drop constraint consentimientos_clienta_id_fkey,
  add constraint consentimientos_clienta_id_fkey
    foreign key (clienta_id) references public.clientas (id) on delete restrict;

-- ------------------------------------------------- 2. corrección de ventas --
alter table public.ventas
  add column corrige_venta_id uuid references public.ventas (id) on delete restrict,
  add constraint ventas_corrige_una_vez unique (corrige_venta_id);

comment on column public.ventas.corrige_venta_id is
  'Venta anulada que esta venta corrige. Hereda su evolución.';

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

  -- La evolución que generó la venta se conserva: la tomará la venta corregida.
  update public.ventas
     set anulada_at = now(),
         anulada_por = auth.uid(),
         motivo_anulacion = v_motivo
   where id = p_venta_id
  returning * into v_venta;

  return v_venta;
end;
$$;

-- registrar_venta: igual que en 0011, más p_venta.corrige_venta_id.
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
  v_corrige         uuid;
  v_original        public.ventas;
  v_evolucion_id    uuid;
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

  -- Corrección de una venta anulada: se valida antes de tomar número.
  v_corrige := nullif(p_venta ->> 'corrige_venta_id', '')::uuid;
  if v_corrige is not null then
    select * into v_original from public.ventas where id = v_corrige for update;
    if v_original.id is null then
      raise exception 'La venta que se corrige no existe';
    end if;
    if v_original.anulada_at is null then
      raise exception 'Solo se puede corregir una venta anulada';
    end if;
    if exists (select 1 from public.ventas where corrige_venta_id = v_corrige) then
      raise exception 'Esa venta anulada ya tiene su venta corregida';
    end if;
  end if;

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
    estado_sunat, notas, usuario_id, corrige_venta_id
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
    auth.uid(),
    v_corrige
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

    -- Si corrige una venta anulada, la anotación de aquella (con sus fotos)
    -- pasa a esta venta: el tratamiento fue real, lo equivocado era el cobro.
    -- Se mueve a la clienta de esta venta por si el error era la clienta.
    if v_corrige is not null then
      select id into v_evolucion_id from public.evoluciones where venta_id = v_corrige;
    end if;

    if v_evolucion_id is not null then
      update public.evoluciones
         set clienta_id    = v_clienta_id,
             venta_id      = v_venta.id,
             detalle       = v_detalle,
             productos     = nullif(trim(coalesce(v_evolucion ->> 'productos', '')), ''),
             observaciones = nullif(trim(coalesce(v_evolucion ->> 'observaciones', '')), ''),
             presupuesto   = v_total
       where id = v_evolucion_id;
    else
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
  end if;

  return v_venta;
end;
$$;

revoke execute on function public.registrar_venta(jsonb, jsonb) from public, anon;
grant execute on function public.registrar_venta(jsonb, jsonb) to authenticated;

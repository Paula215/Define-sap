-- ============================================================================
-- Define — Belleza Integral · Esquema base (Fase 1)
-- Todas las tablas del modelo de datos. Las de fases posteriores se crean
-- desde ahora para no requerir migraciones destructivas más adelante.
-- ============================================================================

create extension if not exists pg_trgm;

-- Actualiza updated_at en cada UPDATE. Se engancha a todas las tablas.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- perfiles --
create table public.perfiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  nombre      text not null default '',
  rol         text not null default 'staff' check (rol in ('staff')),
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Cada usuario creado en Supabase Auth obtiene automáticamente su perfil.
create or replace function public.crear_perfil_para_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.crear_perfil_para_usuario();

-- --------------------------------------------------------- config_negocio --
-- Fila única. Guarda los datos del negocio y los correlativos de comprobantes.
create table public.config_negocio (
  id                      uuid primary key default gen_random_uuid(),
  fila_unica              boolean not null default true unique check (fila_unica),
  razon_social            text not null default '',
  ruc                     text not null default '',
  direccion               text not null default '',
  serie_boleta            text not null default 'B001',
  serie_interna           text not null default 'INT',
  correlativo_electronica integer not null default 0 check (correlativo_electronica >= 0),
  correlativo_interna     integer not null default 0 check (correlativo_interna >= 0),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- ---------------------------------------------------------------- clientas --
create table public.clientas (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  apellido          text not null default '',
  fecha_nacimiento  date,
  lugar_nacimiento  text,
  fecha_registro    date not null default current_date,
  servicio_ingreso  text,
  correo            text,
  telefono          text,
  distrito          text,
  alergias          text,
  enfermedades      text,
  medicamentos      text,
  notas             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index clientas_busqueda_idx
  on public.clientas using gin ((nombre || ' ' || apellido) gin_trgm_ops);
create index clientas_telefono_idx on public.clientas (telefono);

-- --------------------------------------------------------------- servicios --
create table public.servicios (
  id          uuid primary key default gen_random_uuid(),
  codigo      text not null unique,
  descripcion text not null,
  tipo        text not null,
  precio      numeric(10,2) not null check (precio >= 0),
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index servicios_tipo_idx on public.servicios (tipo);

-- ------------------------------------------------------------------ ventas --
create table public.ventas (
  id               uuid primary key default gen_random_uuid(),
  fecha            timestamptz not null default now(),
  clienta_id       uuid references public.clientas (id) on delete set null,
  clienta_nombre   text not null,
  tipo_comprobante text not null check (tipo_comprobante in ('electronica', 'interna')),
  serie            text not null,
  numero           integer not null check (numero > 0),
  metodo_pago      text not null check (metodo_pago in ('Yape', 'Plin', 'Tarjeta', 'Transferencia', 'Efectivo')),
  subtotal         numeric(10,2) not null check (subtotal >= 0),
  descuento        numeric(10,2) not null default 0 check (descuento >= 0),
  adelanto         numeric(10,2) not null default 0 check (adelanto >= 0),
  total            numeric(10,2) not null check (total >= 0),
  saldo            numeric(10,2) not null check (saldo >= 0),
  estado_sunat     text not null default 'no_aplica'
                   check (estado_sunat in ('no_aplica', 'pendiente', 'enviado', 'aceptado', 'rechazado')),
  cdr_ref          text,
  sunat_error      text,
  notas            text,
  usuario_id       uuid references public.perfiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Red de seguridad: jamás dos comprobantes con el mismo número.
  constraint ventas_comprobante_unico unique (tipo_comprobante, serie, numero)
);

create index ventas_fecha_idx on public.ventas (fecha desc);
create index ventas_clienta_idx on public.ventas (clienta_id);
create index ventas_estado_sunat_idx on public.ventas (estado_sunat)
  where tipo_comprobante = 'electronica';

-- ------------------------------------------------------------- venta_items --
create table public.venta_items (
  id          uuid primary key default gen_random_uuid(),
  venta_id    uuid not null references public.ventas (id) on delete cascade,
  servicio_id uuid references public.servicios (id) on delete set null,
  descripcion text not null,
  precio      numeric(10,2) not null check (precio >= 0),
  cantidad    integer not null default 1 check (cantidad > 0),
  subtotal    numeric(10,2) not null check (subtotal >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index venta_items_venta_idx on public.venta_items (venta_id);

-- ------------------------------------------------------------- evoluciones --
create table public.evoluciones (
  id           uuid primary key default gen_random_uuid(),
  clienta_id   uuid not null references public.clientas (id) on delete cascade,
  fecha        date not null default current_date,
  detalle      text not null default '',
  productos    text,
  observaciones text,
  presupuesto  numeric(10,2) check (presupuesto >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index evoluciones_clienta_idx on public.evoluciones (clienta_id, fecha desc);

-- ------------------------------------------- tablas de fases posteriores ----
-- Se crean ahora (con RLS) para que las fases 2-4 no toquen el esquema.

create table public.citas (
  id                    uuid primary key default gen_random_uuid(),
  clienta_id            uuid references public.clientas (id) on delete set null,
  clienta_nombre        text not null,
  fecha                 date not null,
  hora                  time not null,
  duracion_min          integer not null default 60 check (duracion_min > 0),
  servicio              text,
  notas                 text,
  estado                text not null default 'agendada'
                        check (estado in ('agendada', 'confirmada', 'atendida', 'cancelada')),
  gcal_event_id         text,
  recordatorios_activos boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index citas_fecha_idx on public.citas (fecha, hora);
create index citas_clienta_idx on public.citas (clienta_id);

create table public.recordatorios (
  id              uuid primary key default gen_random_uuid(),
  cita_id         uuid not null references public.citas (id) on delete cascade,
  tipo            text not null check (tipo in ('confirmacion', '24h', '3h')),
  programado_para timestamptz not null,
  estado          text not null default 'pendiente'
                  check (estado in ('pendiente', 'enviado', 'fallido', 'cancelado')),
  wa_message_id   text,
  error           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint recordatorios_unico_por_tipo unique (cita_id, tipo)
);

create index recordatorios_pendientes_idx on public.recordatorios (programado_para)
  where estado = 'pendiente';

create table public.evolucion_fotos (
  id           uuid primary key default gen_random_uuid(),
  evolucion_id uuid not null references public.evoluciones (id) on delete cascade,
  tipo         text not null check (tipo in ('antes', 'despues')),
  storage_path text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index evolucion_fotos_evolucion_idx on public.evolucion_fotos (evolucion_id);

create table public.consentimientos (
  id         uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references public.clientas (id) on delete cascade,
  fecha      timestamptz not null default now(),
  texto      text not null,
  firma_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index consentimientos_clienta_idx on public.consentimientos (clienta_id);

create table public.paquetes (
  id             uuid primary key default gen_random_uuid(),
  clienta_id     uuid not null references public.clientas (id) on delete cascade,
  nombre         text not null,
  servicio_id    uuid references public.servicios (id) on delete set null,
  sesiones_total integer not null check (sesiones_total > 0),
  sesiones_usadas integer not null default 0 check (sesiones_usadas >= 0),
  fecha_compra   date not null default current_date,
  vencimiento    date,
  venta_id       uuid references public.ventas (id) on delete set null,
  estado         text not null default 'activo' check (estado in ('activo', 'agotado', 'vencido')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint paquetes_sesiones_coherentes check (sesiones_usadas <= sesiones_total)
);

create index paquetes_clienta_idx on public.paquetes (clienta_id);

create table public.paquete_consumos (
  id         uuid primary key default gen_random_uuid(),
  paquete_id uuid not null references public.paquetes (id) on delete cascade,
  fecha      date not null default current_date,
  cita_id    uuid references public.citas (id) on delete set null,
  nota       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index paquete_consumos_paquete_idx on public.paquete_consumos (paquete_id);

create table public.insumos (
  id           uuid primary key default gen_random_uuid(),
  nombre       text not null,
  categoria    text,
  unidad       text not null default 'unidad',
  stock        numeric(10,2) not null default 0,
  stock_minimo numeric(10,2) not null default 0 check (stock_minimo >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.movimientos_insumo (
  id          uuid primary key default gen_random_uuid(),
  insumo_id   uuid not null references public.insumos (id) on delete cascade,
  tipo        text not null check (tipo in ('entrada', 'salida', 'ajuste')),
  cantidad    numeric(10,2) not null,
  lote        text,
  vencimiento date,
  fecha       timestamptz not null default now(),
  motivo      text,
  venta_id    uuid references public.ventas (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index movimientos_insumo_insumo_idx on public.movimientos_insumo (insumo_id, fecha desc);

-- --------------------------------------------- trigger updated_at en todas --
do $$
declare
  t text;
begin
  foreach t in array array[
    'perfiles', 'config_negocio', 'clientas', 'servicios', 'ventas', 'venta_items',
    'evoluciones', 'citas', 'recordatorios', 'evolucion_fotos', 'consentimientos',
    'paquetes', 'paquete_consumos', 'insumos', 'movimientos_insumo'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

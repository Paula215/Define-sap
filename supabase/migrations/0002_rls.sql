-- ============================================================================
-- Row Level Security
-- Los 2 usuarios del estudio comparten el mismo nivel de acceso. Un perfil con
-- activo=false pierde el acceso sin necesidad de borrar nada.
-- Los datos de salud de las clientas son sensibles: sin sesión válida no hay
-- lectura posible en ninguna tabla.
-- ============================================================================

-- Función auxiliar: ¿el usuario de la sesión es staff activo?
-- SECURITY DEFINER evita recursión de políticas al consultar perfiles.
create or replace function public.es_staff_activo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and activo
  );
$$;

revoke execute on function public.es_staff_activo() from public, anon;
grant execute on function public.es_staff_activo() to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'config_negocio', 'clientas', 'servicios', 'ventas', 'venta_items',
    'evoluciones', 'citas', 'recordatorios', 'evolucion_fotos', 'consentimientos',
    'paquetes', 'paquete_consumos', 'insumos', 'movimientos_insumo'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy staff_total on public.%I
         for all to authenticated
         using (public.es_staff_activo())
         with check (public.es_staff_activo())', t);
  end loop;
end;
$$;

-- perfiles: lectura para el staff; cada quien solo edita su propio nombre.
-- Activar o desactivar un perfil se hace desde el panel de Supabase.
alter table public.perfiles enable row level security;

create policy perfiles_lectura on public.perfiles
  for select to authenticated
  using (public.es_staff_activo() or id = auth.uid());

create policy perfiles_actualizar_propio on public.perfiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Un usuario no puede reactivarse ni cambiarse el rol a sí mismo: esos campos
-- solo se modifican desde el panel de Supabase (service_role).
create or replace function public.proteger_campos_perfil()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) <> 'service_role'
     and auth.uid() is not null then
    new.activo := old.activo;
    new.rol := old.rol;
  end if;
  return new;
end;
$$;

create trigger proteger_campos_perfil
  before update on public.perfiles
  for each row execute function public.proteger_campos_perfil();

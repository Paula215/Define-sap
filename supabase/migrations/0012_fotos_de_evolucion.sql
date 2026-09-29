-- ============================================================================
-- Fotos del antes y el después en el historial de evolución.
--
-- La tabla evolucion_fotos ya existía (0001) con su RLS. Aquí se crea el
-- bucket donde viven los archivos. Es PRIVADO: son fotos de salud de las
-- clientas, así que no hay URL pública posible; la app las muestra con URLs
-- firmadas de corta duración, y solo el staff activo puede leer, subir o
-- borrar, igual que la política staff_total de las tablas.
--
-- Ruta de cada archivo: <clienta_id>/<evolucion_id>/<uuid>.jpg
--
-- Postgres no puede borrar archivos del bucket, así que al eliminar una
-- evolución (o anular la venta que la generó) la app borra también sus
-- archivos; la fila de evolucion_fotos se va sola por el on delete cascade.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evolucion-fotos',
  'evolucion-fotos',
  false,
  10485760,  -- 10 MB; la app las comprime antes de subir a unos cientos de KB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy evolucion_fotos_leer on storage.objects
  for select to authenticated
  using (bucket_id = 'evolucion-fotos' and public.es_staff_activo());

create policy evolucion_fotos_subir on storage.objects
  for insert to authenticated
  with check (bucket_id = 'evolucion-fotos' and public.es_staff_activo());

create policy evolucion_fotos_borrar on storage.objects
  for delete to authenticated
  using (bucket_id = 'evolucion-fotos' and public.es_staff_activo());

-- ============================================================================
-- Fase 4: consentimientos informados con firma.
--
-- Un consentimiento firmado es un documento: una vez guardado no se edita ni se
-- borra desde la app. La firma es un PNG en un bucket privado, igual que las
-- fotos de evolución. Ruta: <clienta_id>/<uuid>.png
-- ============================================================================

alter table public.consentimientos
  add column clienta_nombre text not null default '',
  add column clienta_dni text,
  add column usuario_id uuid default auth.uid() references public.perfiles (id) on delete set null;

revoke update, delete, truncate on public.consentimientos from anon, authenticated;

-- Texto base que propone el formulario. {clienta}, {dni}, {servicio} y {fecha}
-- se reemplazan al abrirlo. Se edita desde Configuración.
alter table public.config_negocio
  add column texto_consentimiento text not null default
'Yo, {clienta}, identificada con DNI {dni}, autorizo a Define — Belleza Integral a realizarme el siguiente tratamiento: {servicio}.

Declaro que:
1. Me explicaron en qué consiste el tratamiento, los cuidados que debo seguir y sus posibles molestias o efectos.
2. Pude hacer preguntas y me las respondieron.
3. Informé con la verdad sobre mis alergias, enfermedades y medicamentos.
4. Entiendo que los resultados varían de una persona a otra.

San Borja, {fecha}';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('consentimientos', 'consentimientos', false, 2097152, array['image/png'])
on conflict (id) do nothing;

create policy consentimientos_leer on storage.objects
  for select to authenticated
  using (bucket_id = 'consentimientos' and public.es_staff_activo());

create policy consentimientos_subir on storage.objects
  for insert to authenticated
  with check (bucket_id = 'consentimientos' and public.es_staff_activo());

-- Solo se puede borrar una firma que no llegó a quedar en un consentimiento
-- (se subió el archivo y falló el registro).
create policy consentimientos_borrar_sueltas on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'consentimientos'
    and public.es_staff_activo()
    and not exists (select 1 from public.consentimientos c where c.firma_path = objects.name)
  );

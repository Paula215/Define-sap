-- ============================================================================
-- Datos de prueba — SOLO para el entorno local (supabase db reset).
-- Este archivo NO se aplica en la nube: allá los usuarios se crean desde el
-- panel de Supabase y las clientas las carga el estudio.
-- ============================================================================

-- Usuarios de desarrollo: recepcion@define.pe / duena@define.pe · clave: define123
-- Los campos de token van en cadena vacía (no NULL): GoTrue los lee como texto.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
  d.email, crypt('define123', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('nombre', d.nombre), now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('recepcion@define.pe', 'Recepción'),
  ('duena@define.pe', 'Dueña')
) as d(email, nombre)
where not exists (select 1 from auth.users u where u.email = d.email);

-- Identidad de correo para que funcione el login con contraseña.
insert into auth.identities (id, user_id, identity_data, provider, provider_id, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email),
       'email', u.id::text, now(), now(), now()
from auth.users u
where u.email in ('recepcion@define.pe', 'duena@define.pe')
on conflict do nothing;

-- Desde 0006 un perfil nace con activo = false. En la nube se habilita a mano
-- desde el panel; aquí se habilitan los de desarrollo para poder trabajar.
update public.perfiles p
   set activo = true
  from auth.users u
 where u.id = p.id
   and u.email in ('recepcion@define.pe', 'duena@define.pe');

-- Sin clientas de ejemplo: el estudio trabaja con su padrón real, que se carga
-- aparte desde el registro histórico. Inventar fichas aquí solo las mezclaba
-- con las de verdad y había que volver a borrarlas.

-- ============================================================================
-- Un perfil nuevo nace sin acceso.
--
-- Hasta ahora `perfiles.activo` tenía `default true`, y el trigger
-- `crear_perfil_para_usuario` no lo especifica al insertar. Encadenado con
-- `es_staff_activo()` y la política `staff_total`, eso significaba que
-- cualquier cuenta recién creada obtenía lectura y escritura sobre las 14
-- tablas — historiales clínicos incluidos. La única barrera era que el
-- registro público estuviera desactivado en el panel de Supabase: un solo
-- interruptor, fuera del código y fácil de encender sin querer.
--
-- Con el default en false, una cuenta nueva no puede leer nada hasta que
-- alguien la habilite a mano desde el panel (Table Editor → perfiles →
-- activo = true). El trigger `proteger_campos_perfil` impide que un usuario
-- se active a sí mismo, así que el permiso siempre lo concede un tercero.
--
-- No toca los perfiles existentes: `set default` solo aplica a filas nuevas.
-- ============================================================================

alter table public.perfiles alter column activo set default false;

comment on column public.perfiles.activo is
  'Concede acceso a todo el sistema vía es_staff_activo(). Nace en false: '
  'hay que habilitarlo a mano desde el panel de Supabase.';

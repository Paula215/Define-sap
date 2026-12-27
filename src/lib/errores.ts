/**
 * Traduce los errores de Supabase/Postgres a mensajes en español que recepción
 * pueda entender. Los mensajes que levanta `registrar_venta` ya vienen en
 * español y se muestran tal cual.
 */

const MENSAJES_AUTH: Record<string, string> = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'Email not confirmed': 'La cuenta aún no está confirmada.',
  'User not found': 'No existe una cuenta con ese correo.',
  'Failed to fetch': 'No se pudo conectar con el servidor. Revisa tu conexión a internet.',
}

const MENSAJES_PG: Record<string, string> = {
  '23505': 'Ya existe un registro con esos datos.',
  '23503': 'No se puede eliminar: hay información asociada a este registro.',
  '23514': 'Hay un dato fuera del rango permitido. Revisa los valores ingresados.',
  '42501': 'No tienes permiso para realizar esta acción.',
  'PGRST301': 'Tu sesión expiró. Vuelve a iniciar sesión.',
}

export function mensajeError(error: unknown): string {
  if (!error) return 'Ocurrió un error inesperado.'

  if (typeof error === 'string') return MENSAJES_AUTH[error] ?? error

  const e = error as { message?: string; code?: string; details?: string }

  if (e.code && MENSAJES_PG[e.code]) return MENSAJES_PG[e.code]
  if (e.message && MENSAJES_AUTH[e.message]) return MENSAJES_AUTH[e.message]

  // Los errores propios de la base llegan como "... raise exception ..." con el
  // texto ya redactado en español.
  if (e.message) return e.message

  return 'Ocurrió un error inesperado. Intenta nuevamente.'
}

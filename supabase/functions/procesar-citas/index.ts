/**
 * procesar-citas — la única pieza que habla con Google Calendar y WhatsApp.
 *
 * La llaman el cron de Postgres cada 5 minutos (cabecera x-cron-secret) y la
 * app justo después de guardar una cita (sesión de un usuario activo), para que
 * la confirmación salga al momento. Es seguro llamarla de más: cada envío se
 * toma una sola vez y cada evento de calendario tiene un id fijo.
 *
 *   {}                    → sincroniza y envía lo pendiente
 *   {"accion": "estado"}  → solo dice qué integraciones están configuradas
 */
import { createClient } from '@supabase/supabase-js'
import { calendarioConfigurado, sincronizarCitas } from './calendario.ts'
import { enviarRecordatorios, whatsappConfigurado } from './whatsapp.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const responder = (cuerpo: unknown, status = 200) =>
  Response.json(cuerpo, { status, headers: CORS })

async function autorizado(req: Request): Promise<boolean> {
  const secreto = Deno.env.get('CRON_SECRET')
  if (secreto && req.headers.get('x-cron-secret') === secreto) return true

  const sesion = req.headers.get('Authorization')
  if (!sesion) return false
  const comoUsuario = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: sesion } }, auth: { persistSession: false } },
  )
  const { data } = await comoUsuario.rpc('es_staff_activo')
  return data === true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (!(await autorizado(req))) return responder({ error: 'No autorizado' }, 401)

  const configuradas = { calendario: calendarioConfigurado(), whatsapp: whatsappConfigurado() }

  const cuerpo = await req.json().catch(() => ({}))
  if (cuerpo?.accion === 'estado') return responder({ configuradas })

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  // Independientes: si Google falla, los recordatorios salen igual.
  const [calendario, whatsapp] = await Promise.allSettled([
    configuradas.calendario ? sincronizarCitas(admin) : null,
    configuradas.whatsapp ? enviarRecordatorios(admin) : null,
  ])
  for (const r of [calendario, whatsapp]) {
    if (r.status === 'rejected') console.error('procesar-citas:', r.reason)
  }

  const resultado = (r: PromiseSettledResult<unknown>) =>
    r.status === 'fulfilled' ? r.value : { error: 'Falló; revisa los registros de la función.' }
  return responder({
    configuradas,
    calendario: resultado(calendario),
    whatsapp: resultado(whatsapp),
  })
})

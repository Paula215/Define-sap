/**
 * Envío de recordatorios con plantillas `utility` aprobadas por Meta, en el
 * formato de la WhatsApp Cloud API:
 *   POST {WA_API_BASE_URL}/{WA_PHONE_NUMBER_ID}/messages
 *
 * Las tres plantillas reciben las mismas cuatro variables, en este orden:
 *   {{1}} nombre · {{2}} servicio · {{3}} fecha · {{4}} hora
 */
import type { SupabaseClient } from '@supabase/supabase-js'

const PLANTILLAS: Record<string, string> = {
  confirmacion: 'WA_TEMPLATE_CONFIRMACION',
  '24h': 'WA_TEMPLATE_24H',
  '3h': 'WA_TEMPLATE_3H',
}
const VARIABLES = [
  'WA_API_BASE_URL',
  'WA_TOKEN',
  'WA_PHONE_NUMBER_ID',
  ...Object.values(PLANTILLAS),
]

type Recordatorio = {
  id: string
  tipo: string
  clienta_nombre: string
  telefono: string | null
  servicio: string | null
  fecha: string
  hora: string
}

export const whatsappConfigurado = () => VARIABLES.every((v) => Deno.env.get(v))

/** "987 654 321" → "51987654321". Devuelve null si no parece un celular. */
export function numeroWhatsApp(telefono: string | null): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '').replace(/^00/, '')
  if (/^9\d{8}$/.test(digitos)) return `51${digitos}`
  // Con código de país: los de Perú también tienen que ser celulares.
  if (digitos.startsWith('51')) return /^519\d{8}$/.test(digitos) ? digitos : null
  return digitos.length >= 10 && digitos.length <= 15 ? digitos : null
}

async function enviar(r: Recordatorio): Promise<string> {
  const numero = numeroWhatsApp(r.telefono)
  if (!numero) {
    throw new Error(
      r.telefono ? `«${r.telefono}» no es un celular válido.` : 'La clienta no tiene teléfono registrado.',
    )
  }

  const momento = new Date(`${r.fecha}T${r.hora}-05:00`)
  const formato = (opciones: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', ...opciones }).format(momento)
  const variables = [
    r.clienta_nombre,
    r.servicio?.trim() || 'tu atención',
    formato({ weekday: 'long', day: 'numeric', month: 'long' }),
    formato({ hour: 'numeric', minute: '2-digit', hour12: true }),
  ]

  let respuesta: Response
  try {
    respuesta = await fetch(
      `${Deno.env.get('WA_API_BASE_URL')!.replace(/\/$/, '')}/${Deno.env.get('WA_PHONE_NUMBER_ID')}/messages`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(20_000),
        headers: {
          Authorization: `Bearer ${Deno.env.get('WA_TOKEN')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: numero,
          type: 'template',
          template: {
            name: Deno.env.get(PLANTILLAS[r.tipo]),
            language: { code: Deno.env.get('WA_TEMPLATE_IDIOMA') ?? 'es' },
            components: [
              {
                type: 'body',
                // Meta rechaza saltos de línea y espacios repetidos en las variables.
                parameters: variables.map((v) => ({
                  type: 'text',
                  text: v.replace(/\s+/g, ' ').trim(),
                })),
              },
            ],
          },
        }),
      },
    )
  } catch {
    throw new Error('No hubo respuesta de WhatsApp. Verifica si el mensaje llegó antes de reintentar.')
  }

  const datos = await respuesta.json().catch(() => ({}))
  const mensajeId = datos.messages?.[0]?.id
  if (!respuesta.ok || !mensajeId) {
    throw new Error(`WhatsApp rechazó el mensaje: ${datos.error?.message ?? respuesta.status}`)
  }
  return mensajeId
}

export async function enviarRecordatorios(db: SupabaseClient) {
  const { data, error } = await db.rpc('tomar_recordatorios')
  if (error) throw error

  let enviados = 0
  let fallidos = 0
  await Promise.all(
    (data as Recordatorio[]).map(async (r) => {
      let cambios: Record<string, unknown>
      try {
        const id = await enviar(r)
        cambios = { estado: 'enviado', wa_message_id: id, enviado_at: new Date().toISOString() }
        enviados++
      } catch (e) {
        cambios = { estado: 'fallido', error: e instanceof Error ? e.message : String(e) }
        fallidos++
      }
      // Si la cita se movió entretanto, el recordatorio ya volvió a 'pendiente'
      // con la fecha nueva y no hay que pisarlo.
      const { error: errorGuardar } = await db
        .from('recordatorios')
        .update(cambios)
        .eq('id', r.id)
        .eq('estado', 'enviando')
      if (errorGuardar) console.error('No se pudo guardar el resultado del recordatorio', r.id)
    }),
  )
  return { enviados, fallidos }
}

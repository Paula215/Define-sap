/** Sincronización de una sola vía: las citas del sistema → Google Calendar. */
import type { SupabaseClient } from '@supabase/supabase-js'

const URL_TOKEN = Deno.env.get('GOOGLE_TOKEN_URL') ?? 'https://oauth2.googleapis.com/token'
const URL_API = Deno.env.get('GOOGLE_API_URL') ?? 'https://www.googleapis.com/calendar/v3'
const VARIABLES = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REFRESH_TOKEN',
  'GOOGLE_CALENDAR_ID',
]
const LIMITE = 20

type Cita = {
  id: string
  clienta_nombre: string
  clienta_telefono: string | null
  fecha: string
  hora: string
  duracion_min: number
  servicio: string | null
  estado: string
  updated_at: string
  clientas: { telefono: string | null } | null
}

export const calendarioConfigurado = () => VARIABLES.every((v) => Deno.env.get(v))

async function obtenerToken(): Promise<string> {
  const r = await fetch(URL_TOKEN, {
    method: 'POST',
    signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({
      client_id: Deno.env.get('GOOGLE_CLIENT_ID')!,
      client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET')!,
      refresh_token: Deno.env.get('GOOGLE_REFRESH_TOKEN')!,
      grant_type: 'refresh_token',
    }),
  })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok || !datos.access_token) {
    throw new Error(
      `Google rechazó las credenciales del calendario (${datos.error ?? r.status}). Hay que renovar el acceso.`,
    )
  }
  return datos.access_token
}

/** Las notas no se copian: pueden traer datos de salud. */
function eventoDe(c: Cita) {
  const inicio = new Date(`${c.fecha}T${c.hora}-05:00`) // Perú no tiene horario de verano
  const fin = new Date(inicio.getTime() + c.duracion_min * 60_000)
  const telefono = c.clientas?.telefono?.trim() || c.clienta_telefono
  return {
    status: 'confirmed',
    summary: [c.clienta_nombre, c.servicio].filter(Boolean).join(' — '),
    description: [telefono && `Teléfono: ${telefono}`, 'Agendada desde el sistema Define.']
      .filter(Boolean)
      .join('\n'),
    start: { dateTime: inicio.toISOString(), timeZone: 'America/Lima' },
    end: { dateTime: fin.toISOString(), timeZone: 'America/Lima' },
  }
}

async function llevarAGoogle(cita: Cita, token: string): Promise<string | null> {
  const eventos = `${URL_API}/calendars/${encodeURIComponent(Deno.env.get('GOOGLE_CALENDAR_ID')!)}/events`
  // El id del evento sale del id de la cita: si dos ejecuciones coinciden, la
  // segunda actualiza el mismo evento en lugar de duplicarlo.
  const eventoId = cita.id.replaceAll('-', '')
  const pedir = (metodo: string, url: string, cuerpo?: unknown) =>
    fetch(url, {
      method: metodo,
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    })

  if (cita.estado === 'cancelada') {
    const r = await pedir('DELETE', `${eventos}/${eventoId}`)
    await r.body?.cancel()
    // 404/410: el evento nunca se creó o ya se había borrado.
    if (!r.ok && r.status !== 404 && r.status !== 410) {
      throw new Error(`Google Calendar no pudo borrar el evento (${r.status}).`)
    }
    return null
  }

  const evento = eventoDe(cita)
  let r = await pedir('PUT', `${eventos}/${eventoId}`, evento)
  if (r.status === 404) {
    await r.body?.cancel()
    r = await pedir('POST', eventos, { id: eventoId, ...evento })
    if (r.status === 409) {
      await r.body?.cancel()
      r = await pedir('PUT', `${eventos}/${eventoId}`, evento)
    }
  }
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) {
    throw new Error(`Google Calendar rechazó la cita: ${datos.error?.message ?? r.status}`)
  }
  return eventoId
}

export async function sincronizarCitas(db: SupabaseClient) {
  const { data, error } = await db
    .from('citas')
    .select('*, clientas(telefono)')
    .neq('gcal_estado', 'sincronizado')
    .order('updated_at')
    .limit(LIMITE)
    .returns<Cita[]>()
  if (error) throw error

  let sincronizadas = 0
  let errores = 0
  if (data.length === 0) return { sincronizadas, errores }

  let token = ''
  let falloToken: unknown = null
  try {
    token = await obtenerToken()
  } catch (e) {
    falloToken = e
  }

  for (const cita of data) {
    let cambios: Record<string, unknown>
    try {
      if (falloToken) throw falloToken
      cambios = {
        gcal_event_id: await llevarAGoogle(cita, token),
        gcal_estado: 'sincronizado',
        gcal_error: null,
      }
      sincronizadas++
    } catch (e) {
      cambios = { gcal_estado: 'error', gcal_error: e instanceof Error ? e.message : String(e) }
      errores++
    }

    // Si la cita cambió mientras se hablaba con Google, lo que quedó allá puede
    // ser la versión anterior: se deja pendiente para la próxima vuelta.
    const { data: guardada, error: errorGuardar } = await db
      .from('citas')
      .update(cambios)
      .eq('id', cita.id)
      .eq('updated_at', cita.updated_at)
      .select('id')
    if (errorGuardar) throw errorGuardar
    if (guardada.length === 0) {
      await db.from('citas').update({ gcal_estado: 'pendiente' }).eq('id', cita.id)
    }
  }
  return { sincronizadas, errores }
}

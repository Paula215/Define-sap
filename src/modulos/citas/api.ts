import { supabase } from '@/lib/supabase'
import { fechaLarga, hora, hoyISO } from '@/lib/formato'
import type { Database } from '@/tipos/database'

export type CitaNueva = Database['public']['Tables']['citas']['Insert']
export type EstadoCita = 'agendada' | 'confirmada' | 'atendida' | 'cancelada'

const COLUMNAS = '*, clientas(nombre, telefono), recordatorios(*)'

/** Citas entre dos días, ambos incluidos, con sus recordatorios. */
export async function listarCitas(desde: string, hasta: string) {
  const { data, error } = await supabase
    .from('citas')
    .select(COLUMNAS)
    .gte('fecha', desde)
    .lte('fecha', hasta)
    .order('fecha')
    .order('hora')
    .order('programado_para', { referencedTable: 'recordatorios' })
  if (error) throw error
  return data
}

export type Cita = Awaited<ReturnType<typeof listarCitas>>[number]

export async function proximasCitasDeClienta(clientaId: string) {
  const { data, error } = await supabase
    .from('citas')
    .select('id, fecha, hora, servicio, estado')
    .eq('clienta_id', clientaId)
    .gte('fecha', hoyISO())
    .in('estado', ['agendada', 'confirmada'])
    .order('fecha')
    .order('hora')
  if (error) throw error
  return data
}

/**
 * Los recordatorios y la marca de «por sincronizar» los pone la base de datos
 * con triggers: aquí solo se guarda la cita.
 */
export async function guardarCita(cita: CitaNueva & { id?: string }) {
  const { id, ...campos } = cita
  const { error } = id
    ? await supabase.from('citas').update(campos).eq('id', id)
    : await supabase.from('citas').insert(campos)
  if (error) throw error
}

export async function cambiarEstadoCita(id: string, estado: EstadoCita) {
  const { error } = await supabase.from('citas').update({ estado }).eq('id', id)
  if (error) throw error
}

/** Devuelve a la cola un recordatorio que falló. */
export async function reintentarRecordatorio(id: string) {
  const { error } = await supabase
    .from('recordatorios')
    .update({ estado: 'pendiente', error: null, programado_para: new Date().toISOString() })
    .eq('id', id)
    .eq('estado', 'fallido')
  if (error) throw error
}

/**
 * Pide a la Edge Function que envíe ya lo pendiente. Si falla no es un error
 * para recepción: el cron lo reintenta a los pocos minutos.
 */
export async function procesarPendientes() {
  const { error } = await supabase.functions.invoke('procesar-citas', { body: {} })
  if (error) console.warn('procesar-citas no respondió; lo hará el cron.', error)
}

export type Integraciones = { instalada: boolean; calendario: boolean; whatsapp: boolean }

/** Qué integraciones tienen sus credenciales cargadas en el servidor. */
export async function estadoIntegraciones(): Promise<Integraciones> {
  const { data, error } = await supabase.functions.invoke('procesar-citas', {
    body: { accion: 'estado' },
  })
  if (error || !data?.configuradas) {
    return { instalada: false, calendario: false, whatsapp: false }
  }
  return { instalada: true, ...data.configuradas }
}

/** Manda el teléfono de la ficha; el de la cita es para quien no tiene ficha. */
export function telefonoDe(c: Cita): string | null {
  return c.clientas?.telefono?.trim() || c.clienta_telefono
}

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

/** ¿Se cruzan en el tiempo dos citas del mismo día? */
export function seCruzan(
  a: { hora: string; duracion_min: number },
  b: { hora: string; duracion_min: number },
): boolean {
  return (
    minutos(a.hora) < minutos(b.hora) + b.duracion_min &&
    minutos(b.hora) < minutos(a.hora) + a.duracion_min
  )
}

/** Abre WhatsApp con un mensaje listo para que recepción lo revise y envíe. */
export function enlaceWhatsApp(c: Cita): string | null {
  const digitos = (telefonoDe(c) ?? '').replace(/\D/g, '')
  if (digitos.length < 9) return null
  const numero = digitos.length === 9 ? `51${digitos}` : digitos
  const nombre = c.clientas?.nombre ?? c.clienta_nombre
  const texto =
    `Hola ${nombre}, te recordamos tu cita${c.servicio ? ` de ${c.servicio}` : ''} en Define — ` +
    `Belleza Integral: ${fechaLarga(c.fecha)}, ${hora(c.hora)}.`
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

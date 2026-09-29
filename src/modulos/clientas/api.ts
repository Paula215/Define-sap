import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type Clienta = Database['public']['Tables']['clientas']['Row']
export type ClientaNueva = Database['public']['Tables']['clientas']['Insert']
export type Evolucion = Database['public']['Tables']['evoluciones']['Row']
export type EvolucionNueva = Database['public']['Tables']['evoluciones']['Insert']

/**
 * Tope de filas por consulta. El listado completo se trae de una sola vez: con
 * unos cientos de fichas no compensa paginar, pero si alguna vez se alcanza el
 * tope la pantalla lo avisa en lugar de recortar en silencio.
 */
export const TOPE_CLIENTAS = 1000

export async function listarClientas(busqueda = ''): Promise<Clienta[]> {
  let q = supabase.from('clientas').select('*').order('nombre')
  const texto = busqueda.trim()
  if (texto) {
    // Busca por nombre, apellido, teléfono o DNI.
    const patron = `%${texto}%`
    q = q.or(`nombre.ilike.${patron},apellido.ilike.${patron},telefono.ilike.${patron},dni.ilike.${patron}`)
  }
  const { data, error } = await q.limit(TOPE_CLIENTAS)
  if (error) throw error
  return data
}

export async function obtenerClienta(id: string): Promise<Clienta> {
  const { data, error } = await supabase.from('clientas').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function guardarClienta(clienta: ClientaNueva & { id?: string }) {
  const { id, ...campos } = clienta
  const { data, error } = id
    ? await supabase.from('clientas').update(campos).eq('id', id).select().single()
    : await supabase.from('clientas').insert(campos).select().single()
  if (error) throw error
  return data
}

export async function listarEvoluciones(clientaId: string): Promise<Evolucion[]> {
  const { data, error } = await supabase
    .from('evoluciones')
    .select('*')
    .eq('clienta_id', clientaId)
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

export async function guardarEvolucion(evolucion: EvolucionNueva & { id?: string }) {
  const { id, ...campos } = evolucion
  const { data, error } = id
    ? await supabase.from('evoluciones').update(campos).eq('id', id).select().single()
    : await supabase.from('evoluciones').insert(campos).select().single()
  if (error) throw error
  return data
}

export async function eliminarEvolucion(id: string) {
  const { error } = await supabase.from('evoluciones').delete().eq('id', id)
  if (error) throw error
}

/** Comprobantes emitidos a una clienta, para mostrarlos en su ficha. */
export async function listarVentasDeClienta(clientaId: string) {
  const { data, error } = await supabase
    .from('ventas')
    .select('id, fecha, serie, numero, tipo_comprobante, total, saldo, estado_sunat')
    .eq('clienta_id', clientaId)
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

/** ¿La clienta tiene algún dato de salud que deba avisarse antes de atender? */
export function tieneAlertaMedica(c: Clienta): boolean {
  return Boolean(c.alergias?.trim() || c.enfermedades?.trim() || c.medicamentos?.trim())
}

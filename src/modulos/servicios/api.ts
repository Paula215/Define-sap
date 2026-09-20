import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type Servicio = Database['public']['Tables']['servicios']['Row']
export type ServicioNuevo = Database['public']['Tables']['servicios']['Insert']

export async function listarServicios(soloActivos = false): Promise<Servicio[]> {
  let q = supabase.from('servicios').select('*').order('codigo')
  if (soloActivos) q = q.eq('activo', true)
  const { data, error } = await q
  if (error) throw error
  return data
}

export async function guardarServicio(servicio: ServicioNuevo & { id?: string }) {
  const { id, ...campos } = servicio
  const { data, error } = id
    ? await supabase.from('servicios').update(campos).eq('id', id).select().single()
    : await supabase.from('servicios').insert(campos).select().single()
  if (error) throw error
  return data
}

export async function cambiarEstadoServicio(id: string, activo: boolean) {
  const { error } = await supabase.from('servicios').update({ activo }).eq('id', id)
  if (error) throw error
}

/** Categorías presentes en el catálogo, ordenadas alfabéticamente. */
export function categoriasDe(servicios: Servicio[]): string[] {
  return [...new Set(servicios.map((s) => s.tipo))].sort((a, b) => a.localeCompare(b, 'es'))
}

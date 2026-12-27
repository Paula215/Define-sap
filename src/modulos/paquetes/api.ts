import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type PaqueteNuevo = Database['public']['Tables']['paquetes']['Insert']

export async function listarPaquetes(clientaId: string) {
  const { data, error } = await supabase
    .from('paquetes')
    .select('*, servicios(descripcion), ventas(id, serie, numero, anulada_at), paquete_consumos(*)')
    .eq('clienta_id', clientaId)
    .order('fecha_compra', { ascending: false })
    .order('fecha', { referencedTable: 'paquete_consumos', ascending: false })
  if (error) throw error
  return data
}

export type Paquete = Awaited<ReturnType<typeof listarPaquetes>>[number]

/** El estado y las sesiones usadas los calcula la base de datos. */
export async function guardarPaquete(paquete: PaqueteNuevo & { id?: string }) {
  const { id, ...campos } = paquete
  const { error } = id
    ? await supabase.from('paquetes').update(campos).eq('id', id)
    : await supabase.from('paquetes').insert(campos)
  if (error) throw error
}

export async function usarSesion(paqueteId: string, fecha: string, nota: string) {
  const { error } = await supabase
    .from('paquete_consumos')
    .insert({ paquete_id: paqueteId, fecha, nota: nota.trim() || null })
  if (error) throw error
}

/** Borra un consumo registrado por error; la sesión vuelve al paquete. */
export async function devolverSesion(consumoId: string) {
  const { error } = await supabase.from('paquete_consumos').delete().eq('id', consumoId)
  if (error) throw error
}

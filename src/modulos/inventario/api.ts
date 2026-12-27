import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type Insumo = Database['public']['Tables']['insumos']['Row']
export type Movimiento = Database['public']['Tables']['movimientos_insumo']['Row']
export type TipoMovimiento = 'entrada' | 'salida' | 'ajuste'

export async function listarInsumos(): Promise<Insumo[]> {
  const { data, error } = await supabase.from('insumos').select('*').order('nombre')
  if (error) throw error
  return data
}

/** ¿Hay que reponerlo? Los archivados no avisan. */
export function estaBajo(i: Insumo): boolean {
  return i.activo && Number(i.stock) <= Number(i.stock_minimo)
}

/** El stock no se guarda por aquí: solo cambia con `registrarMovimiento`. */
export async function guardarInsumo(insumo: {
  id?: string
  nombre: string
  categoria: string | null
  unidad: string
  stock_minimo: number
}) {
  const { id, ...campos } = insumo
  const { data, error } = id
    ? await supabase.from('insumos').update(campos).eq('id', id).select().single()
    : await supabase.from('insumos').insert(campos).select().single()
  if (error) throw error
  return data
}

export async function archivarInsumo(id: string, activo: boolean) {
  const { error } = await supabase.from('insumos').update({ activo }).eq('id', id)
  if (error) throw error
}

export type DatosMovimiento = {
  insumo_id: string
  tipo: TipoMovimiento
  /** En un ajuste es lo que se contó; la base calcula la diferencia. */
  cantidad: number
  motivo: string
  lote: string
  vencimiento: string
}

export async function registrarMovimiento(m: DatosMovimiento) {
  const { error } = await supabase.rpc('registrar_movimiento', {
    p_insumo_id: m.insumo_id,
    p_tipo: m.tipo,
    p_cantidad: m.cantidad,
    p_motivo: m.motivo,
    p_lote: m.tipo === 'entrada' ? m.lote : undefined,
    p_vencimiento: m.tipo === 'entrada' && m.vencimiento ? m.vencimiento : undefined,
  })
  if (error) throw error
}

export async function listarMovimientos(insumoId: string): Promise<Movimiento[]> {
  const { data, error } = await supabase
    .from('movimientos_insumo')
    .select('*')
    .eq('insumo_id', insumoId)
    .order('fecha', { ascending: false })
    .limit(100)
  if (error) throw error
  return data
}

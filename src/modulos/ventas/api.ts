import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type Venta = Database['public']['Tables']['ventas']['Row']
export type VentaItem = Database['public']['Tables']['venta_items']['Row']

export type MetodoPago = 'Yape' | 'Plin' | 'Tarjeta' | 'Transferencia' | 'Efectivo'
export const METODOS_PAGO: MetodoPago[] = ['Yape', 'Plin', 'Tarjeta', 'Transferencia', 'Efectivo']

export type ItemCarrito = {
  /** Identificador local para manejar la lista en pantalla. */
  clave: string
  servicio_id: string | null
  descripcion: string
  precio: number
  cantidad: number
}

export type DatosVenta = {
  tipo_comprobante: 'electronica' | 'interna'
  metodo_pago: MetodoPago
  clienta_id: string | null
  clienta_nombre: string
  descuento: number
  adelanto: number
  notas: string
}

/**
 * Registra la venta llamando a la función `registrar_venta` de Postgres.
 * Los correlativos y los montos definitivos los calcula la base de datos:
 * lo que devuelve esta llamada es la verdad del comprobante.
 */
export async function registrarVenta(datos: DatosVenta, items: ItemCarrito[]): Promise<Venta> {
  const { data, error } = await supabase.rpc('registrar_venta', {
    p_venta: {
      tipo_comprobante: datos.tipo_comprobante,
      metodo_pago: datos.metodo_pago,
      clienta_id: datos.clienta_id,
      clienta_nombre: datos.clienta_nombre,
      descuento: datos.descuento,
      adelanto: datos.adelanto,
      notas: datos.notas,
    },
    p_items: items.map((i) => ({
      servicio_id: i.servicio_id,
      descripcion: i.descripcion,
      precio: i.precio,
      cantidad: i.cantidad,
    })),
  })
  if (error) throw error
  return data as unknown as Venta
}

export type FiltrosVentas = {
  desde?: string
  hasta?: string
  tipo_comprobante?: 'electronica' | 'interna' | ''
  metodo_pago?: string
  servicio_id?: string
}

export async function listarVentas(filtros: FiltrosVentas = {}) {
  let q = supabase
    .from('ventas')
    .select('*, venta_items(id, descripcion, precio, cantidad, subtotal, servicio_id)')
    .order('fecha', { ascending: false })

  if (filtros.desde) q = q.gte('fecha', `${filtros.desde}T00:00:00`)
  if (filtros.hasta) q = q.lte('fecha', `${filtros.hasta}T23:59:59`)
  if (filtros.tipo_comprobante) q = q.eq('tipo_comprobante', filtros.tipo_comprobante)
  if (filtros.metodo_pago) q = q.eq('metodo_pago', filtros.metodo_pago)

  const { data, error } = await q.limit(1000)
  if (error) throw error

  // El filtro por servicio se aplica sobre los ítems ya traídos: son pocas
  // ventas por periodo y así se evita una consulta anidada en PostgREST.
  if (filtros.servicio_id) {
    return data.filter((v) => v.venta_items.some((i) => i.servicio_id === filtros.servicio_id))
  }
  return data
}

export type VentaConItems = Awaited<ReturnType<typeof listarVentas>>[number]

export async function obtenerVenta(id: string) {
  const { data, error } = await supabase
    .from('ventas')
    .select('*, venta_items(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function obtenerConfigNegocio() {
  const { data, error } = await supabase.from('config_negocio').select('*').single()
  if (error) throw error
  return data
}

export type ConfigNegocio = Awaited<ReturnType<typeof obtenerConfigNegocio>>

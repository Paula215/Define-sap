import { supabase } from '@/lib/supabase'
import type { Database } from '@/tipos/database'

export type Venta = Database['public']['Tables']['ventas']['Row']
export type VentaItem = Database['public']['Tables']['venta_items']['Row']

/**
 * Emisión de boletas electrónicas desde el sistema.
 *
 * Hoy el estudio emite sus boletas electrónicas a mano desde el portal de
 * SUNAT, que lleva su propia numeración de la serie B001. Si el sistema
 * emitiera también, consumiría números que chocarían con los del portal, así
 * que el punto de venta solo registra boletas internas (serie INT).
 *
 * Al entrar la Fase 2 (Agente Define, envío a SUNAT) se pone en true: eso
 * devuelve el selector de tipo de comprobante al punto de venta. Antes de
 * activarlo hay que sembrar config_negocio.correlativo_electronica con el
 * último número realmente emitido desde el portal.
 */
export const EMISION_ELECTRONICA_HABILITADA = false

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
  notas: string
  /** Lo que se anota en la historia de la clienta. Se ignora sin clienta. */
  evolucion: DatosEvolucion
  /** Venta anulada que esta corrige: su anotación en la historia pasa a esta. */
  corrige_venta_id: string | null
}

export type DatosEvolucion = {
  detalle: string
  productos: string
  observaciones: string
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
      notas: datos.notas,
      evolucion: datos.evolucion,
      corrige_venta_id: datos.corrige_venta_id,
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

/**
 * Anula una venta mal registrada: conserva su número y deja de sumar a los
 * ingresos. La anotación que generó en la historia de la clienta se conserva
 * y la toma la venta que la corrija.
 */
export async function anularVenta(id: string, motivo: string): Promise<Venta> {
  const { data, error } = await supabase.rpc('anular_venta', {
    p_venta_id: id,
    p_motivo: motivo,
  })
  if (error) throw error
  return data
}

/** Venta que corrigió a una venta anulada, si ya se registró. */
export async function obtenerCorreccion(ventaId: string) {
  const { data, error } = await supabase
    .from('ventas')
    .select('id, serie, numero')
    .eq('corrige_venta_id', ventaId)
    .maybeSingle()
  if (error) throw error
  return data
}

/** Anotación que una venta generó en la historia, para copiarla al corregirla. */
export async function obtenerEvolucionDeVenta(ventaId: string) {
  const { data, error } = await supabase
    .from('evoluciones')
    .select('detalle, productos, observaciones')
    .eq('venta_id', ventaId)
    .maybeSingle()
  if (error) throw error
  return data
}

export type FiltrosVentas = {
  desde?: string
  hasta?: string
  tipo_comprobante?: 'electronica' | 'interna' | ''
  metodo_pago?: string
  servicio_id?: string
  /** Los reportes no cuentan las ventas anuladas; la lista de comprobantes sí las muestra. */
  sin_anuladas?: boolean
}

/**
 * Perú no observa horario de verano: el desfase con UTC es siempre -05:00.
 * Sin la zona explícita, Postgres interpreta el límite en UTC y toda venta
 * posterior a las 7 p.m. de Lima cae fuera del día que le corresponde.
 */
const ZONA_PERU = '-05:00'

/** Día siguiente en formato aaaa-mm-dd, para usarlo como límite exclusivo. */
function diaSiguiente(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number)
  const siguiente = new Date(a, m - 1, d + 1)
  const mes = String(siguiente.getMonth() + 1).padStart(2, '0')
  const fecha = String(siguiente.getDate()).padStart(2, '0')
  return `${siguiente.getFullYear()}-${mes}-${fecha}`
}

/** Máximo de filas que entrega la API por consulta (max_rows). */
export const TOPE_VENTAS = 1000

/** Trae todas las ventas del periodo, por tandas: un total recortado sería un error. */
export async function listarTodasLasVentas(filtros: FiltrosVentas = {}) {
  const todas: VentaConItems[] = []
  for (let desde = 0; ; desde += TOPE_VENTAS) {
    const { filas, hayMas } = await traerVentas(filtros, desde)
    todas.push(...filas)
    if (!hayMas) return todas
  }
}

/** Las ventas más recientes, hasta TOPE_VENTAS. */
export async function listarVentas(filtros: FiltrosVentas = {}) {
  return (await traerVentas(filtros, 0)).filas
}

async function traerVentas(filtros: FiltrosVentas, desde: number) {
  let q = supabase
    .from('ventas')
    .select('*, venta_items(id, descripcion, precio, cantidad, subtotal, servicio_id)')
    .order('fecha', { ascending: false })
    .order('id')

  // El límite superior es exclusivo (00:00 del día siguiente) para no perder
  // las ventas de los últimos segundos del día.
  if (filtros.desde) q = q.gte('fecha', `${filtros.desde}T00:00:00${ZONA_PERU}`)
  if (filtros.hasta) q = q.lt('fecha', `${diaSiguiente(filtros.hasta)}T00:00:00${ZONA_PERU}`)
  if (filtros.tipo_comprobante) q = q.eq('tipo_comprobante', filtros.tipo_comprobante)
  if (filtros.metodo_pago) q = q.eq('metodo_pago', filtros.metodo_pago)
  if (filtros.sin_anuladas) q = q.is('anulada_at', null)

  const { data, error } = await q.range(desde, desde + TOPE_VENTAS - 1)
  if (error) throw error
  const hayMas = data.length === TOPE_VENTAS

  // El filtro por servicio se aplica sobre los ítems ya traídos: son pocas
  // ventas por periodo y así se evita una consulta anidada en PostgREST.
  if (filtros.servicio_id) {
    return {
      filas: data.filter((v) => v.venta_items.some((i) => i.servicio_id === filtros.servicio_id)),
      hayMas,
    }
  }
  return { filas: data, hayMas }
}

export type VentaConItems = Awaited<ReturnType<typeof traerVentas>>['filas'][number]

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

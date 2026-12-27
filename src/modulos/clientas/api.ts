import { supabase } from '@/lib/supabase'
import { comprimirFoto } from '@/lib/imagenes'
import type { Database } from '@/tipos/database'

export type Clienta = Database['public']['Tables']['clientas']['Row']
export type ClientaNueva = Database['public']['Tables']['clientas']['Insert']
export type Evolucion = Database['public']['Tables']['evoluciones']['Row']
export type EvolucionNueva = Database['public']['Tables']['evoluciones']['Insert']
export type TipoFoto = 'antes' | 'despues'
export type FotoEvolucion = {
  id: string
  tipo: TipoFoto
  storage_path: string
  /** URL firmada de corta duración: el bucket es privado. */
  url: string
}
export type EvolucionConFotos = Evolucion & { fotos: FotoEvolucion[] }

/** Bucket privado de las fotos de evolución (migración 0012). */
const BUCKET_FOTOS = 'evolucion-fotos'
/** Vigencia de las URLs firmadas, en segundos. */
const VIGENCIA_URL = 60 * 60

/**
 * Tope de filas por consulta. El listado completo se trae de una sola vez: con
 * unos cientos de fichas no compensa paginar, pero si alguna vez se alcanza el
 * tope la pantalla lo avisa en lugar de recortar en silencio.
 */
export const TOPE_CLIENTAS = 1000

export async function listarClientas(busqueda = ''): Promise<Clienta[]> {
  let q = supabase.from('clientas').select('*').order('nombre')
  // Cada palabra debe aparecer en el nombre, apellido, teléfono o DNI: así
  // «Ana Pérez» encuentra a la clienta aunque estén en columnas distintas. Se
  // quitan los signos que PostgREST interpreta como parte del filtro.
  const palabras = busqueda.replace(/[,()"\\%*]/g, ' ').split(/\s+/).filter(Boolean)
  for (const palabra of palabras) {
    const patron = `%${palabra}%`
    q = q.or(
      `nombre.ilike.${patron},apellido.ilike.${patron},telefono.ilike.${patron},dni.ilike.${patron}`,
    )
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

export async function listarEvoluciones(clientaId: string): Promise<EvolucionConFotos[]> {
  const { data, error } = await supabase
    .from('evoluciones')
    .select('*, evolucion_fotos(id, tipo, storage_path, created_at)')
    .eq('clienta_id', clientaId)
    .order('fecha', { ascending: false })
    .order('created_at', { referencedTable: 'evolucion_fotos' })
  if (error) throw error

  // Una sola llamada firma las URLs de todas las fotos de la clienta.
  const rutas = data.flatMap((ev) => ev.evolucion_fotos.map((f) => f.storage_path))
  const urls = new Map<string, string>()
  if (rutas.length > 0) {
    const { data: firmadas, error: errorFirma } = await supabase.storage
      .from(BUCKET_FOTOS)
      .createSignedUrls(rutas, VIGENCIA_URL)
    if (errorFirma) throw errorFirma
    for (const f of firmadas) if (f.path && f.signedUrl) urls.set(f.path, f.signedUrl)
  }

  return data.map(({ evolucion_fotos, ...ev }) => ({
    ...ev,
    fotos: evolucion_fotos
      .filter((f) => urls.has(f.storage_path))
      .map((f) => ({
        id: f.id,
        tipo: f.tipo as TipoFoto,
        storage_path: f.storage_path,
        url: urls.get(f.storage_path)!,
      })),
  }))
}

export async function guardarEvolucion(evolucion: EvolucionNueva & { id?: string }) {
  const { id, ...campos } = evolucion
  const { data, error } = id
    ? await supabase.from('evoluciones').update(campos).eq('id', id).select().single()
    : await supabase.from('evoluciones').insert(campos).select().single()
  if (error) throw error
  return data
}

/** Elimina la entrada y sus fotos (la base no puede borrar archivos del bucket). */
export async function eliminarEvolucion(id: string) {
  const { data: fotos, error: errorFotos } = await supabase
    .from('evolucion_fotos')
    .select('storage_path')
    .eq('evolucion_id', id)
  if (errorFotos) throw errorFotos

  const { error } = await supabase.from('evoluciones').delete().eq('id', id)
  if (error) throw error

  await borrarArchivosDeFotos(fotos.map((f) => f.storage_path))
}

/**
 * Comprime y sube fotos a una entrada de evolución. Si falla el registro en la
 * tabla, borra los archivos ya subidos para no dejar fotos sueltas.
 */
export async function subirFotos(
  clientaId: string,
  evolucionId: string,
  tipo: TipoFoto,
  archivos: File[],
) {
  const subidas: string[] = []
  try {
    for (const archivo of archivos) {
      const foto = await comprimirFoto(archivo)
      const ruta = `${clientaId}/${evolucionId}/${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage
        .from(BUCKET_FOTOS)
        .upload(ruta, foto, { contentType: 'image/jpeg' })
      if (error) throw error
      subidas.push(ruta)
    }

    if (subidas.length > 0) {
      const { error } = await supabase
        .from('evolucion_fotos')
        .insert(subidas.map((ruta) => ({ evolucion_id: evolucionId, tipo, storage_path: ruta })))
      if (error) throw error
    }
  } catch (e) {
    await borrarArchivosDeFotos(subidas)
    throw e
  }
}

export async function eliminarFotos(fotos: Pick<FotoEvolucion, 'id' | 'storage_path'>[]) {
  if (fotos.length === 0) return
  const { error } = await supabase
    .from('evolucion_fotos')
    .delete()
    .in(
      'id',
      fotos.map((f) => f.id),
    )
  if (error) throw error
  await borrarArchivosDeFotos(fotos.map((f) => f.storage_path))
}

/**
 * Borra archivos del bucket. Se llama después de borrar sus filas: si esto
 * fallara quedaría un archivo huérfano (invisible en la app), no una foto rota.
 */
export async function borrarArchivosDeFotos(rutas: string[]) {
  if (rutas.length === 0) return
  const { error } = await supabase.storage.from(BUCKET_FOTOS).remove(rutas)
  if (error) console.error('No se pudieron borrar archivos de fotos', rutas, error)
}

/** Comprobantes emitidos a una clienta, para mostrarlos en su ficha. */
export async function listarVentasDeClienta(clientaId: string) {
  const { data, error } = await supabase
    .from('ventas')
    .select('id, fecha, serie, numero, tipo_comprobante, total, saldo, estado_sunat, anulada_at')
    .eq('clienta_id', clientaId)
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

/** ¿La clienta tiene algún dato de salud que deba avisarse antes de atender? */
export function tieneAlertaMedica(c: Clienta): boolean {
  return Boolean(c.alergias?.trim() || c.enfermedades?.trim() || c.medicamentos?.trim())
}

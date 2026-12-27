import { supabase } from '@/lib/supabase'

/** Bucket privado de las firmas (migración 0016). */
const BUCKET = 'consentimientos'

export async function listarConsentimientos(clientaId: string) {
  const { data, error } = await supabase
    .from('consentimientos')
    .select('id, fecha, texto')
    .eq('clienta_id', clientaId)
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

export async function obtenerConsentimiento(id: string) {
  const { data, error } = await supabase.from('consentimientos').select('*').eq('id', id).single()
  if (error) throw error
  const { data: firma, error: errorFirma } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(data.firma_path, 60 * 60)
  if (errorFirma) throw errorFirma
  return { ...data, firma_url: firma.signedUrl }
}

/** Una vez guardado no se puede editar ni borrar: es un documento firmado. */
export async function guardarConsentimiento(datos: {
  clienta: { id: string; nombre: string; dni: string | null }
  texto: string
  firma: Blob
}) {
  const ruta = `${datos.clienta.id}/${crypto.randomUUID()}.png`
  const { error: errorSubida } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, datos.firma, { contentType: 'image/png' })
  if (errorSubida) throw errorSubida

  const { data, error } = await supabase
    .from('consentimientos')
    .insert({
      clienta_id: datos.clienta.id,
      clienta_nombre: datos.clienta.nombre,
      clienta_dni: datos.clienta.dni,
      texto: datos.texto,
      firma_path: ruta,
    })
    .select('id')
    .single()
  if (error) {
    await supabase.storage.from(BUCKET).remove([ruta])
    throw error
  }
  return data
}

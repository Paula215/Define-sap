/**
 * Reduce una foto del celular antes de subirla. Una foto de cámara pesa de 3 a
 * 8 MB; a 1600 px por lado y calidad 0.85 queda en unos cientos de KB y sigue
 * viéndose bien para comparar el antes y el después. Así el almacenamiento
 * del plan gratuito de Supabase (1 GB) alcanza para miles de fotos.
 */
const LADO_MAXIMO = 1600
const CALIDAD = 0.85

export async function comprimirFoto(archivo: File): Promise<Blob> {
  let imagen: ImageBitmap
  try {
    // 'from-image' respeta la orientación EXIF: la foto no sale girada.
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`No se pudo leer «${archivo.name}». Usa una foto JPG o PNG.`)
  }

  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height))
  const ancho = Math.round(imagen.width * escala)
  const alto = Math.round(imagen.height * escala)

  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, ancho, alto)
  imagen.close()

  return new Promise((resolver, rechazar) =>
    lienzo.toBlob(
      (blob) =>
        blob ? resolver(blob) : rechazar(new Error(`No se pudo procesar «${archivo.name}».`)),
      'image/jpeg',
      CALIDAD,
    ),
  )
}

import { useEffect, useMemo } from 'react'
import type { FotoEvolucion } from './api'

type Props = {
  titulo: string
  /** Fotos ya guardadas en la entrada. */
  guardadas: FotoEvolucion[]
  /** Fotos elegidas que todavía no se suben. */
  nuevas: File[]
  onAgregar: (archivos: File[]) => void
  onQuitarNueva: (indice: number) => void
  onQuitarGuardada: (foto: FotoEvolucion) => void
}

/**
 * Grupo de fotos (antes o después) dentro del formulario de evolución. En el
 * celular, el botón ofrece la cámara o la galería y permite elegir varias.
 */
export function SelectorFotos({
  titulo,
  guardadas,
  nuevas,
  onAgregar,
  onQuitarNueva,
  onQuitarGuardada,
}: Props) {
  // Vista previa local de las fotos aún no subidas.
  const previas = useMemo(() => nuevas.map((f) => URL.createObjectURL(f)), [nuevas])
  useEffect(() => () => previas.forEach((url) => URL.revokeObjectURL(url)), [previas])

  const vacio = guardadas.length === 0 && nuevas.length === 0

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{titulo}</span>
      <div className="flex flex-wrap gap-2">
        {guardadas.map((f) => (
          <Miniatura key={f.id} url={f.url} onQuitar={() => onQuitarGuardada(f)} />
        ))}
        {previas.map((url, i) => (
          <Miniatura key={url} url={url} nueva onQuitar={() => onQuitarNueva(i)} />
        ))}

        {/* Sin `capture`: así el celular ofrece la galería además de la cámara. */}
        <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-morado/30 text-center text-xs text-morado hover:bg-lila-suave">
          <span className="text-xl leading-none">+</span>
          <span className="mt-1">{vacio ? 'Agregar fotos' : 'Agregar'}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              const archivos = Array.from(e.target.files ?? [])
              if (archivos.length > 0) onAgregar(archivos)
              // Permite volver a elegir la misma foto si se quitó por error.
              e.target.value = ''
            }}
          />
        </label>
      </div>
    </div>
  )
}

function Miniatura({
  url,
  nueva = false,
  onQuitar,
}: {
  url: string
  nueva?: boolean
  onQuitar: () => void
}) {
  return (
    <div className="relative h-20 w-20">
      <img src={url} alt="" className="h-full w-full rounded-lg object-cover" />
      {nueva && (
        <span className="absolute bottom-1 left-1 rounded bg-morado/80 px-1 text-[10px] text-white">
          Nueva
        </span>
      )}
      <button
        type="button"
        onClick={onQuitar}
        aria-label="Quitar foto"
        className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-sm leading-none text-white shadow"
      >
        ×
      </button>
    </div>
  )
}

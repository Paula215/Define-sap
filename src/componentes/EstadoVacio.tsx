import type { ReactNode } from 'react'

export function EstadoVacio({
  titulo,
  descripcion,
  accion,
}: {
  titulo: string
  descripcion?: string
  accion?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-gris bg-white px-6 py-12 text-center">
      <p className="font-display text-lg text-morado">{titulo}</p>
      {descripcion && <p className="mt-1 text-sm text-plomo/70">{descripcion}</p>}
      {accion && <div className="mt-4 flex justify-center">{accion}</div>}
    </div>
  )
}

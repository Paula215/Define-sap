import type { ReactNode } from 'react'

type Tono = 'info' | 'exito' | 'alerta' | 'error'

const TONOS: Record<Tono, string> = {
  info: 'bg-lila-suave text-morado border-morado/20',
  exito: 'bg-green-50 text-green-800 border-green-200',
  alerta: 'bg-amber-50 text-amber-900 border-amber-300',
  error: 'bg-red-50 text-red-800 border-red-300',
}

export function Aviso({
  tono = 'info',
  titulo,
  children,
  className = '',
}: {
  tono?: Tono
  titulo?: string
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={`rounded-lg border px-4 py-3 text-sm ${TONOS[tono]} ${className}`} role="status">
      {titulo && <p className="font-semibold">{titulo}</p>}
      {children}
    </div>
  )
}

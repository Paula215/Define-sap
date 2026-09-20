import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variante = 'primario' | 'secundario' | 'peligro' | 'texto'
type Tamaño = 'normal' | 'grande'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-morado text-white hover:bg-morado-oscuro disabled:bg-morado/40',
  secundario:
    'bg-white text-morado border border-morado/30 hover:bg-lila-suave disabled:text-morado/40',
  peligro: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
  texto: 'text-morado hover:bg-lila-suave disabled:text-plomo/40',
}

const TAMAÑOS: Record<Tamaño, string> = {
  normal: 'px-4 py-2 text-sm',
  grande: 'px-6 py-3 text-base',
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante
  tamaño?: Tamaño
  cargando?: boolean
  children: ReactNode
}

export function Boton({
  variante = 'primario',
  tamaño = 'normal',
  cargando = false,
  className = '',
  disabled,
  children,
  ...props
}: Props) {
  return (
    <button
      {...props}
      disabled={disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors
        focus:outline-none focus-visible:ring-2 focus-visible:ring-morado/50 disabled:cursor-not-allowed
        ${VARIANTES[variante]} ${TAMAÑOS[tamaño]} ${className}`}
    >
      {cargando && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
}

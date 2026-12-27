import { useEffect, useRef, type ReactNode } from 'react'

export function Modal({
  abierto,
  titulo,
  onCerrar,
  children,
  ancho = 'max-w-2xl',
}: {
  abierto: boolean
  titulo: string
  onCerrar: () => void
  children: ReactNode
  ancho?: string
}) {
  const dialogo = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Con un modal sobre otro, Escape cierra solo el de encima.
      const abiertos = document.querySelectorAll('[role="dialog"]')
      if (abiertos[abiertos.length - 1] === dialogo.current) onCerrar()
    }
    document.addEventListener('keydown', alPresionar)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alPresionar)
      document.body.style.overflow = ''
    }
  }, [abierto, onCerrar])

  if (!abierto) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div
        ref={dialogo}
        className={`w-full ${ancho} max-h-[92vh] overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl`}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gris bg-white px-5 py-4">
          <h2 className="font-display text-lg text-morado">{titulo}</h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="rounded-lg px-2 py-1 text-2xl leading-none text-plomo/60 hover:bg-hueso hover:text-plomo"
          >
            ×
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  )
}

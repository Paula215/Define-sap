import { useEffect, useRef, type PointerEvent } from 'react'

/**
 * Recuadro para firmar con el dedo, un lápiz o el mouse. `onCambio` entrega el
 * lienzo cuando hay una firma, o null si se borró.
 */
export function LienzoFirma({
  onCambio,
}: {
  onCambio: (firma: HTMLCanvasElement | null) => void
}) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const ultimo = useRef<{ x: number; y: number } | null>(null)

  // Se dibuja a la resolución real de la pantalla para que no salga borrosa.
  // Solo al montar: cambiar el tamaño del lienzo borraría la firma.
  useEffect(() => {
    const c = lienzo.current!
    const escala = window.devicePixelRatio || 1
    c.width = Math.round(c.clientWidth * escala)
    c.height = Math.round(c.clientHeight * escala)
    limpiar(c)
  }, [])

  // Si giran la tablet el lienzo se estira: la posición se calcula por proporción.
  const punto = (e: PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget
    const caja = c.getBoundingClientRect()
    return {
      x: ((e.clientX - caja.left) / caja.width) * c.width,
      y: ((e.clientY - caja.top) / caja.height) * c.height,
    }
  }

  const trazar = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!ultimo.current) return
    const p = punto(e)
    const ctx = e.currentTarget.getContext('2d')!
    ctx.lineWidth = 2.2 * (window.devicePixelRatio || 1)
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#1f1f1f'
    ctx.beginPath()
    ctx.moveTo(ultimo.current.x, ultimo.current.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    // Un toque suelto no es una firma: cuenta cuando hay trazo.
    if (p.x !== ultimo.current.x || p.y !== ultimo.current.y) onCambio(e.currentTarget)
    ultimo.current = p
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-medium">
          Firma de la clienta<span className="ml-0.5 text-red-600">*</span>
        </span>
        <button
          type="button"
          className="text-sm text-morado hover:underline"
          onClick={() => {
            limpiar(lienzo.current!)
            onCambio(null)
          }}
        >
          Borrar y firmar de nuevo
        </button>
      </div>
      <canvas
        ref={lienzo}
        aria-label="Recuadro para firmar"
        className="h-48 w-full touch-none rounded-lg border-2 border-dashed border-morado/40 bg-white"
        onPointerDown={(e) => {
          if (!e.isPrimary) return
          e.currentTarget.setPointerCapture(e.pointerId)
          ultimo.current = punto(e)
        }}
        onPointerMove={(e) => e.isPrimary && trazar(e)}
        onPointerUp={() => (ultimo.current = null)}
        onPointerCancel={() => (ultimo.current = null)}
      />
    </div>
  )
}

/** Fondo blanco: un PNG transparente se vería negro en algunos visores. */
function limpiar(c: HTMLCanvasElement) {
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
}

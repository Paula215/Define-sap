const ESTADOS_SUNAT: Record<string, { texto: string; clase: string }> = {
  no_aplica: { texto: 'Interna', clase: 'bg-gris text-plomo' },
  pendiente: { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-900' },
  enviado: { texto: 'Enviada', clase: 'bg-blue-100 text-blue-800' },
  aceptado: { texto: 'Aceptada', clase: 'bg-green-100 text-green-800' },
  rechazado: { texto: 'Rechazada', clase: 'bg-red-100 text-red-800' },
}

/** Estado del comprobante: una venta anulada se marca como tal, sea del tipo que sea. */
export function BadgeEstadoVenta({
  estado_sunat,
  anulada_at,
}: {
  estado_sunat: string
  anulada_at: string | null
}) {
  if (anulada_at) {
    return (
      <span className="inline-block rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800">
        Anulada
      </span>
    )
  }
  return <BadgeSunat estado={estado_sunat} />
}

export function BadgeSunat({ estado }: { estado: string }) {
  const e = ESTADOS_SUNAT[estado] ?? { texto: estado, clase: 'bg-gris text-plomo' }
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${e.clase}`}>
      {e.texto}
    </span>
  )
}

export function Badge({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-block rounded-full bg-lila px-2.5 py-0.5 text-xs font-medium text-morado ${className}`}
    >
      {children}
    </span>
  )
}

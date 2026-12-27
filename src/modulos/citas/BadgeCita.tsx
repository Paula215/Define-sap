const ESTADOS: Record<string, { texto: string; clase: string }> = {
  agendada: { texto: 'Agendada', clase: 'bg-lila text-morado' },
  confirmada: { texto: 'Confirmada', clase: 'bg-green-100 text-green-800' },
  atendida: { texto: 'Atendida', clase: 'bg-gris text-plomo' },
  cancelada: { texto: 'Cancelada', clase: 'bg-red-100 text-red-800' },
}

export function BadgeCita({ estado }: { estado: string }) {
  const e = ESTADOS[estado]
  return (
    <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${e?.clase}`}>
      {e?.texto ?? estado}
    </span>
  )
}

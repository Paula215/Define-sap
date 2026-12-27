import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Aviso } from '@/componentes/Aviso'
import { fecha, hora } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { proximasCitasDeClienta } from './api'
import { BadgeCita } from './BadgeCita'

/** Próximas citas de una clienta, dentro de su ficha. */
export function PanelCitas({ clientaId }: { clientaId: string }) {
  const { data, error } = useQuery({
    queryKey: ['citas-clienta', clientaId],
    queryFn: () => proximasCitasDeClienta(clientaId),
  })

  return (
    <section className="rounded-xl border border-gris bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg text-morado">Próximas citas</h2>
        <Link
          to={`/citas?clienta=${clientaId}`}
          className="rounded-lg px-4 py-2 text-sm font-medium text-morado hover:bg-lila-suave"
        >
          + Agendar
        </Link>
      </div>
      {error && <Aviso tono="error">{mensajeError(error)}</Aviso>}
      {data?.length === 0 && <p className="text-sm text-plomo/60">No tiene citas agendadas.</p>}
      <ul className="divide-y divide-gris text-sm">
        {data?.map((c) => (
          <li key={c.id}>
            <Link
              to={`/citas?fecha=${c.fecha}`}
              className="flex items-center justify-between gap-2 py-2 hover:bg-lila-suave"
            >
              <span>
                <span className="font-medium text-morado">
                  {fecha(c.fecha)}, {hora(c.hora)}
                </span>
                {c.servicio && <span className="block text-xs text-plomo/60">{c.servicio}</span>}
              </span>
              <BadgeCita estado={c.estado} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

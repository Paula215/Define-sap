import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { listarClientas, obtenerClienta } from '@/modulos/clientas/api'
import { FormClienta } from '@/modulos/clientas/FormClienta'
import { Boton } from '@/componentes/Boton'
import { Modal } from '@/componentes/Modal'
import { nombreCompleto } from '@/lib/formato'

type Props = {
  clientaId: string | null
  onSeleccionar: (clienta: { id: string; nombre: string } | null) => void
  placeholder?: string
  sinCoincidencias?: string
}

/**
 * Busca una clienta con ficha, o deja la venta a nombre de "Cliente varios"
 * (atenciones puntuales que no requieren ficha). Si la clienta es nueva, su
 * ficha se crea aquí mismo sin perder la venta en curso.
 */
export function SelectorClienta({
  clientaId,
  onSeleccionar,
  placeholder = 'Buscar clienta… (vacío = Cliente varios)',
  sinCoincidencias = 'Sin coincidencias. La venta saldrá a nombre de «Cliente varios».',
}: Props) {
  const [busqueda, setBusqueda] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [creando, setCreando] = useState(false)

  // La clienta ya elegida puede venir de la URL (?clienta=…), así que se
  // consulta por id en lugar de buscarla dentro de los resultados de búsqueda.
  const { data: actual } = useQuery({
    queryKey: ['clienta', clientaId],
    queryFn: () => obtenerClienta(clientaId!),
    enabled: Boolean(clientaId),
  })

  const { data: resultados } = useQuery({
    queryKey: ['clientas', busqueda],
    queryFn: () => listarClientas(busqueda),
    enabled: abierto && busqueda.trim() !== '',
  })

  if (clientaId) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-morado/30 bg-lila-suave px-3 py-2">
        <span className="text-sm font-medium text-morado">
          {actual ? nombreCompleto(actual) : 'Cargando…'}
        </span>
        <button
          type="button"
          onClick={() => onSeleccionar(null)}
          className="shrink-0 text-xs text-morado hover:underline"
        >
          Cambiar
        </button>
      </div>
    )
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <input
          type="text"
          value={busqueda}
          placeholder={placeholder}
          onChange={(e) => {
            setBusqueda(e.target.value)
            setAbierto(true)
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => window.setTimeout(() => setAbierto(false), 150)}
          className="w-full rounded-lg border border-gris bg-white px-3 py-2 text-plomo placeholder:text-plomo/40 focus:border-morado focus:ring-1 focus:ring-morado focus:outline-none"
        />

        {abierto && busqueda.trim() !== '' && (
          <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gris bg-white shadow-lg">
            {!resultados || resultados.length === 0 ? (
              <li className="px-3 py-2 text-sm text-plomo/60">
                {sinCoincidencias}
              </li>
            ) : (
              resultados.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm hover:bg-lila-suave"
                    onMouseDown={() => {
                      onSeleccionar({ id: c.id, nombre: nombreCompleto(c) })
                      setBusqueda('')
                      setAbierto(false)
                    }}
                  >
                    <span className="font-medium">{nombreCompleto(c)}</span>
                    {c.telefono && <span className="ml-2 text-xs text-plomo/60">{c.telefono}</span>}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

      <Boton variante="secundario" type="button" onClick={() => setCreando(true)}>
        + Nueva
      </Boton>

      <Modal abierto={creando} titulo="Nueva clienta" onCerrar={() => setCreando(false)}>
        <FormClienta
          onGuardado={(c) => {
            onSeleccionar({ id: c.id, nombre: nombreCompleto(c) })
            setBusqueda('')
            setCreando(false)
          }}
          onCancelar={() => setCreando(false)}
        />
      </Modal>
    </div>
  )
}

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Boton } from '@/componentes/Boton'
import { CampoTexto, CampoArea } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { fecha, hoyISO, money } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { listarEvoluciones, guardarEvolucion, eliminarEvolucion, type Evolucion } from './api'

type Borrador = {
  id?: string
  fecha: string
  detalle: string
  productos: string
  observaciones: string
  presupuesto: string
}

const vacio = (): Borrador => ({
  fecha: hoyISO(),
  detalle: '',
  productos: '',
  observaciones: '',
  presupuesto: '',
})

/** Historial de evolución: una entrada por sesión atendida. */
export function PanelEvoluciones({ clientaId }: { clientaId: string }) {
  const qc = useQueryClient()
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [porEliminar, setPorEliminar] = useState<Evolucion | null>(null)

  const { data: evoluciones, isPending } = useQuery({
    queryKey: ['evoluciones', clientaId],
    queryFn: () => listarEvoluciones(clientaId),
  })

  const refrescar = () => qc.invalidateQueries({ queryKey: ['evoluciones', clientaId] })

  const guardar = useMutation({
    mutationFn: (b: Borrador) =>
      guardarEvolucion({
        id: b.id,
        clienta_id: clientaId,
        fecha: b.fecha,
        detalle: b.detalle.trim(),
        productos: b.productos.trim() || null,
        observaciones: b.observaciones.trim() || null,
        presupuesto: b.presupuesto === '' ? null : Number(b.presupuesto),
      }),
    onSuccess: () => {
      refrescar()
      setBorrador(null)
      setError(null)
    },
    onError: (e) => setError(mensajeError(e)),
  })

  const borrar = useMutation({
    mutationFn: (id: string) => eliminarEvolucion(id),
    onSuccess: () => {
      refrescar()
      setPorEliminar(null)
    },
    onError: (e) => setError(mensajeError(e)),
  })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg text-morado">Historial de evolución</h2>
        <Boton variante="secundario" onClick={() => setBorrador(vacio())}>
          Nueva entrada
        </Boton>
      </div>

      {error && (
        <Aviso tono="error" className="mb-3">
          {error}
        </Aviso>
      )}

      {isPending ? (
        <Cargando />
      ) : !evoluciones || evoluciones.length === 0 ? (
        <EstadoVacio
          titulo="Sin entradas todavía"
          descripcion="Registra el tratamiento realizado, los productos usados y las observaciones de cada sesión."
        />
      ) : (
        <ol className="space-y-3">
          {evoluciones.map((ev) => (
            <li key={ev.id} className="rounded-xl border border-gris bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium text-morado">{fecha(ev.fecha)}</p>
                <div className="flex items-center gap-2">
                  {ev.presupuesto !== null && (
                    <span className="text-sm font-medium">{money(ev.presupuesto)}</span>
                  )}
                  <Boton
                    variante="texto"
                    onClick={() =>
                      setBorrador({
                        id: ev.id,
                        fecha: ev.fecha,
                        detalle: ev.detalle,
                        productos: ev.productos ?? '',
                        observaciones: ev.observaciones ?? '',
                        presupuesto: ev.presupuesto === null ? '' : String(ev.presupuesto),
                      })
                    }
                  >
                    Editar
                  </Boton>
                  <Boton variante="texto" onClick={() => setPorEliminar(ev)}>
                    Eliminar
                  </Boton>
                </div>
              </div>

              {ev.detalle && <p className="mt-2 text-sm whitespace-pre-wrap">{ev.detalle}</p>}
              {ev.productos && (
                <p className="mt-2 text-sm text-plomo/80">
                  <span className="font-medium">Productos: </span>
                  {ev.productos}
                </p>
              )}
              {ev.observaciones && (
                <p className="mt-1 text-sm text-plomo/80">
                  <span className="font-medium">Observaciones: </span>
                  {ev.observaciones}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      <Modal
        abierto={borrador !== null}
        titulo={borrador?.id ? 'Editar entrada' : 'Nueva entrada de evolución'}
        onCerrar={() => setBorrador(null)}
      >
        {borrador && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              guardar.mutate(borrador)
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Fecha"
                type="date"
                required
                value={borrador.fecha}
                onChange={(e) => setBorrador({ ...borrador, fecha: e.target.value })}
              />
              <CampoTexto
                etiqueta="Presupuesto (S/)"
                type="number"
                step="0.01"
                min="0"
                value={borrador.presupuesto}
                onChange={(e) => setBorrador({ ...borrador, presupuesto: e.target.value })}
              />
            </div>

            <CampoArea
              etiqueta="Detalle del tratamiento"
              required
              rows={4}
              value={borrador.detalle}
              onChange={(e) => setBorrador({ ...borrador, detalle: e.target.value })}
            />
            <CampoArea
              etiqueta="Productos usados"
              rows={2}
              value={borrador.productos}
              onChange={(e) => setBorrador({ ...borrador, productos: e.target.value })}
              ayuda="Marca y lote de lo aplicado."
            />
            <CampoArea
              etiqueta="Observaciones"
              rows={2}
              value={borrador.observaciones}
              onChange={(e) => setBorrador({ ...borrador, observaciones: e.target.value })}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Boton variante="secundario" type="button" onClick={() => setBorrador(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardar.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        abierto={porEliminar !== null}
        titulo="Eliminar entrada"
        onCerrar={() => setPorEliminar(null)}
        ancho="max-w-md"
      >
        <p className="text-sm">
          Se eliminará la entrada del <strong>{fecha(porEliminar?.fecha)}</strong>. Esta acción no se
          puede deshacer.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Boton variante="secundario" onClick={() => setPorEliminar(null)}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={borrar.isPending}
            onClick={() => porEliminar && borrar.mutate(porEliminar.id)}
          >
            Eliminar
          </Boton>
        </div>
      </Modal>
    </section>
  )
}

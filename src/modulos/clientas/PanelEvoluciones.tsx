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
import { SelectorFotos } from './SelectorFotos'
import {
  listarEvoluciones,
  guardarEvolucion,
  eliminarEvolucion,
  subirFotos,
  eliminarFotos,
  type EvolucionConFotos,
  type FotoEvolucion,
  type TipoFoto,
} from './api'

type Borrador = {
  id?: string
  fecha: string
  detalle: string
  productos: string
  observaciones: string
  presupuesto: string
  /** Fotos guardadas que siguen en la entrada. */
  fotos: FotoEvolucion[]
  /** Fotos guardadas que se quitaron y se borrarán al guardar. */
  quitadas: FotoEvolucion[]
  nuevas: Record<TipoFoto, File[]>
}

const sinFotosNuevas = (): Record<TipoFoto, File[]> => ({ antes: [], despues: [] })

const vacio = (): Borrador => ({
  fecha: hoyISO(),
  detalle: '',
  productos: '',
  observaciones: '',
  presupuesto: '',
  fotos: [],
  quitadas: [],
  nuevas: sinFotosNuevas(),
})

const GRUPOS: { tipo: TipoFoto; titulo: string }[] = [
  { tipo: 'antes', titulo: 'Antes' },
  { tipo: 'despues', titulo: 'Después' },
]

/** Historial de evolución: una entrada por sesión atendida. */
export function PanelEvoluciones({ clientaId }: { clientaId: string }) {
  const qc = useQueryClient()
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [porEliminar, setPorEliminar] = useState<EvolucionConFotos | null>(null)
  const [fotoAbierta, setFotoAbierta] = useState<FotoEvolucion | null>(null)

  const { data: evoluciones, isPending } = useQuery({
    queryKey: ['evoluciones', clientaId],
    queryFn: () => listarEvoluciones(clientaId),
  })

  const refrescar = () => qc.invalidateQueries({ queryKey: ['evoluciones', clientaId] })

  // Cada paso que termina se descuenta del borrador: si una foto falla y se
  // reintenta, no se duplica la entrada ni las fotos que ya subieron.
  const guardar = useMutation({
    mutationFn: async (b: Borrador) => {
      const ev = await guardarEvolucion({
        id: b.id,
        clienta_id: clientaId,
        fecha: b.fecha,
        detalle: b.detalle.trim(),
        productos: b.productos.trim() || null,
        observaciones: b.observaciones.trim() || null,
        presupuesto: b.presupuesto === '' ? null : Number(b.presupuesto),
      })
      setBorrador((prev) => prev && { ...prev, id: ev.id })

      for (const { tipo } of GRUPOS) {
        if (b.nuevas[tipo].length === 0) continue
        await subirFotos(clientaId, ev.id, tipo, b.nuevas[tipo])
        setBorrador((prev) => prev && { ...prev, nuevas: { ...prev.nuevas, [tipo]: [] } })
      }

      await eliminarFotos(b.quitadas)
      setBorrador((prev) => prev && { ...prev, quitadas: [] })
    },
    onSettled: refrescar,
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
                        fotos: ev.fotos,
                        quitadas: [],
                        nuevas: sinFotosNuevas(),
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
              {ev.fotos.length > 0 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {GRUPOS.map(({ tipo, titulo }) => {
                    const fotos = ev.fotos.filter((f) => f.tipo === tipo)
                    if (fotos.length === 0) return null
                    return (
                      <div key={tipo}>
                        <p className="mb-1 text-xs font-medium text-plomo/60 uppercase">{titulo}</p>
                        <div className="flex flex-wrap gap-2">
                          {fotos.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setFotoAbierta(f)}
                              className="h-20 w-20 overflow-hidden rounded-lg"
                            >
                              <img
                                src={f.url}
                                alt={titulo}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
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

            <fieldset className="space-y-3">
              <legend className="mb-1 text-sm font-semibold tracking-wide text-morado uppercase">
                Fotos
              </legend>
              {GRUPOS.map(({ tipo, titulo }) => (
                <SelectorFotos
                  key={tipo}
                  titulo={titulo}
                  guardadas={borrador.fotos.filter((f) => f.tipo === tipo)}
                  nuevas={borrador.nuevas[tipo]}
                  onAgregar={(archivos) =>
                    setBorrador({
                      ...borrador,
                      nuevas: {
                        ...borrador.nuevas,
                        [tipo]: [...borrador.nuevas[tipo], ...archivos],
                      },
                    })
                  }
                  onQuitarNueva={(i) =>
                    setBorrador({
                      ...borrador,
                      nuevas: {
                        ...borrador.nuevas,
                        [tipo]: borrador.nuevas[tipo].filter((_, j) => j !== i),
                      },
                    })
                  }
                  onQuitarGuardada={(foto) =>
                    setBorrador({
                      ...borrador,
                      fotos: borrador.fotos.filter((f) => f.id !== foto.id),
                      quitadas: [...borrador.quitadas, foto],
                    })
                  }
                />
              ))}
            </fieldset>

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
          Se eliminará la entrada del <strong>{fecha(porEliminar?.fecha)}</strong>
          {porEliminar && porEliminar.fotos.length > 0
            ? ` junto con sus ${porEliminar.fotos.length} foto(s)`
            : ''}
          . Esta acción no se puede deshacer.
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

      <Modal
        abierto={fotoAbierta !== null}
        titulo={fotoAbierta?.tipo === 'antes' ? 'Antes' : 'Después'}
        onCerrar={() => setFotoAbierta(null)}
        ancho="max-w-3xl"
      >
        {fotoAbierta && (
          <img
            src={fotoAbierta.url}
            alt=""
            className="mx-auto max-h-[75vh] w-auto rounded-lg object-contain"
          />
        )}
      </Modal>
    </section>
  )
}

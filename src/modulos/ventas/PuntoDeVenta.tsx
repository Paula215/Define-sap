import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoTexto, CampoSelect, CampoArea } from '@/componentes/Campos'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { money, numeroComprobante } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { listarServicios, categoriasDe } from '@/modulos/servicios/api'
import { SelectorClienta } from './SelectorClienta'
import {
  EMISION_ELECTRONICA_HABILITADA,
  METODOS_PAGO,
  obtenerEvolucionDeVenta,
  obtenerVenta,
  registrarVenta,
  type DatosEvolucion,
  type ItemCarrito,
  type MetodoPago,
  type Venta,
} from './api'

export function PuntoDeVenta() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [params] = useSearchParams()

  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('')
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])
  const [clientaId, setClientaId] = useState<string | null>(params.get('clienta'))
  const [clientaNombre, setClientaNombre] = useState('')
  const [electronica, setElectronica] = useState(EMISION_ELECTRONICA_HABILITADA)
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('Yape')
  const [descuento, setDescuento] = useState('')
  const [notas, setNotas] = useState('')
  const [evolucion, setEvolucion] = useState<DatosEvolucion>({
    detalle: '',
    productos: '',
    observaciones: '',
  })
  const [error, setError] = useState<string | null>(null)

  // ?desde=<id>: corrección de una venta anulada. Se copia su detalle y su
  // anotación en la historia para no volver a armarlas desde cero; al
  // registrar, esa anotación (con sus fotos) pasa a la venta nueva.
  const desde = params.get('desde')
  const [copiada, setCopiada] = useState(false)
  const { data: origen } = useQuery({
    queryKey: ['venta', desde],
    queryFn: () => obtenerVenta(desde!),
    enabled: Boolean(desde),
  })
  const { data: evolucionOrigen, isPending: cargandoEvolucion } = useQuery({
    queryKey: ['evolucion-venta', desde],
    queryFn: () => obtenerEvolucionDeVenta(desde!),
    enabled: Boolean(desde),
  })
  const corrige = origen?.anulada_at ? origen.id : null

  if (origen && !cargandoEvolucion && !copiada) {
    setCopiada(true)
    if (evolucionOrigen) {
      setEvolucion({
        detalle: evolucionOrigen.detalle,
        productos: evolucionOrigen.productos ?? '',
        observaciones: evolucionOrigen.observaciones ?? '',
      })
    }
    setCarrito(
      origen.venta_items.map((i) => ({
        clave: crypto.randomUUID(),
        servicio_id: i.servicio_id,
        descripcion: i.descripcion,
        precio: Number(i.precio),
        cantidad: i.cantidad,
      })),
    )
    setClientaId(origen.clienta_id)
    setClientaNombre(origen.clienta_id ? origen.clienta_nombre : '')
    setMetodoPago(origen.metodo_pago as MetodoPago)
    setDescuento(Number(origen.descuento) > 0 ? String(origen.descuento) : '')
    setNotas(origen.notas ?? '')
  }

  const { data: servicios, isPending } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })

  const activos = useMemo(() => (servicios ?? []).filter((s) => s.activo), [servicios])
  const categorias = useMemo(() => categoriasDe(activos), [activos])

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return activos.filter(
      (s) =>
        (!categoria || s.tipo === categoria) &&
        (!texto ||
          s.descripcion.toLowerCase().includes(texto) ||
          s.codigo.toLowerCase().includes(texto)),
    )
  }, [activos, busqueda, categoria])

  const subtotal = carrito.reduce((suma, i) => suma + i.precio * i.cantidad, 0)
  const desc = Number(descuento) || 0
  const total = Math.max(subtotal - desc, 0)

  const agregar = (s: { id: string; descripcion: string; precio: number }) => {
    setCarrito((prev) => {
      const existente = prev.find((i) => i.servicio_id === s.id)
      if (existente) {
        return prev.map((i) =>
          i.clave === existente.clave ? { ...i, cantidad: i.cantidad + 1 } : i,
        )
      }
      return [
        ...prev,
        {
          clave: crypto.randomUUID(),
          servicio_id: s.id,
          descripcion: s.descripcion,
          precio: Number(s.precio),
          cantidad: 1,
        },
      ]
    })
  }

  const actualizar = (clave: string, cambios: Partial<ItemCarrito>) =>
    setCarrito((prev) => prev.map((i) => (i.clave === clave ? { ...i, ...cambios } : i)))

  const quitar = (clave: string) => setCarrito((prev) => prev.filter((i) => i.clave !== clave))

  const registrar = useMutation({
    mutationFn: () =>
      registrarVenta(
        {
          tipo_comprobante: electronica ? 'electronica' : 'interna',
          metodo_pago: metodoPago,
          clienta_id: clientaId,
          clienta_nombre: clientaNombre,
          descuento: desc,
          notas,
          evolucion,
          corrige_venta_id: corrige,
        },
        carrito,
      ),
    onSuccess: (venta: Venta) => {
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['reportes'] })
      qc.invalidateQueries({ queryKey: ['config-negocio'] })
      if (venta.clienta_id) {
        qc.invalidateQueries({ queryKey: ['evoluciones', venta.clienta_id] })
        qc.invalidateQueries({ queryKey: ['ventas-clienta', venta.clienta_id] })
      }
      if (origen) {
        // La anotación pudo cambiar de clienta si el error era la clienta.
        if (origen.clienta_id) qc.invalidateQueries({ queryKey: ['evoluciones', origen.clienta_id] })
        qc.invalidateQueries({ queryKey: ['correccion', origen.id] })
      }
      navigate(`/ventas/${venta.id}?nueva=1`)
    },
    onError: (e) => setError(mensajeError(e)),
  })

  const puedeRegistrar = carrito.length > 0 && desc <= subtotal

  return (
    <>
      <Encabezado titulo="Nueva venta" descripcion="Registra la atención y emite el comprobante" />

      {origen && (
        <Aviso tono="info" className="mb-4" titulo="Venta corregida">
          Se copiaron los datos de {numeroComprobante(origen.serie, origen.numero)}
          {origen.anulada_at ? ' (anulada)' : ''}. Revísalos, corrige lo que estaba mal y
          registra: se emitirá un comprobante nuevo.
          {corrige && evolucionOrigen && (
            <> Su anotación en la historia, con sus fotos, pasará a la venta nueva.</>
          )}
        </Aviso>
      )}

      {error && (
        <Aviso tono="error" className="mb-4">
          {error}
        </Aviso>
      )}

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Catálogo */}
        <div className="lg:col-span-3">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <CampoTexto
                placeholder="Buscar servicio…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <div className="sm:w-56">
              <CampoSelect value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                <option value="">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </CampoSelect>
            </div>
          </div>

          {isPending ? (
            <Cargando />
          ) : (
            <div className="grid max-h-[28rem] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {visibles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => agregar(s)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-gris bg-white px-3 py-3 text-left transition-colors hover:border-morado hover:bg-lila-suave"
                >
                  <span>
                    <span className="block text-sm font-medium">{s.descripcion}</span>
                    <span className="block text-xs text-plomo/50">{s.tipo}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-morado">
                    {money(s.precio)}
                  </span>
                </button>
              ))}
              {visibles.length === 0 && (
                <p className="col-span-full py-6 text-center text-sm text-plomo/60">
                  Ningún servicio coincide con la búsqueda.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Carrito y datos del comprobante */}
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-xl border border-gris bg-white p-4">
            <h2 className="mb-3 font-display text-lg text-morado">Detalle</h2>

            {carrito.length === 0 ? (
              <p className="py-4 text-center text-sm text-plomo/60">
                Toca un servicio del catálogo para agregarlo.
              </p>
            ) : (
              <ul className="space-y-3">
                {carrito.map((i) => (
                  <li key={i.clave} className="border-b border-gris pb-3 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{i.descripcion}</span>
                      <button
                        type="button"
                        onClick={() => quitar(i.clave)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                    <div className="mt-2 flex items-end gap-2">
                      <label className="flex-1">
                        <span className="mb-0.5 block text-xs text-plomo/60">Precio (S/)</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={i.precio}
                          onChange={(e) =>
                            actualizar(i.clave, { precio: Number(e.target.value) || 0 })
                          }
                          className="w-full rounded-lg border border-gris px-2 py-1.5 text-sm focus:border-morado focus:ring-1 focus:ring-morado focus:outline-none"
                        />
                      </label>
                      <label className="w-20">
                        <span className="mb-0.5 block text-xs text-plomo/60">Cant.</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={i.cantidad}
                          onChange={(e) =>
                            actualizar(i.clave, { cantidad: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-full rounded-lg border border-gris px-2 py-1.5 text-sm focus:border-morado focus:ring-1 focus:ring-morado focus:outline-none"
                        />
                      </label>
                      <span className="pb-1.5 text-sm font-semibold">
                        {money(i.precio * i.cantidad)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-xl border border-gris bg-white p-4">
            <div>
              <span className="mb-1 block text-sm font-medium">Clienta</span>
              <SelectorClienta
                clientaId={clientaId}
                onSeleccionar={(c) => {
                  setClientaId(c?.id ?? null)
                  setClientaNombre(c?.nombre ?? '')
                }}
              />
            </div>

            {clientaId && (
              <fieldset className="space-y-3 rounded-lg border border-gris p-3">
                <legend className="px-1 text-sm font-medium text-morado">
                  Historia de la clienta
                </legend>
                <p className="-mt-1 text-xs text-plomo/60">
                  Se anota en su ficha junto con la venta, con el total como presupuesto. Si dejas
                  el detalle vacío se registran los servicios vendidos.
                </p>
                <CampoArea
                  etiqueta="Detalle del tratamiento"
                  rows={2}
                  placeholder={carrito.map((i) => i.descripcion).join(', ')}
                  value={evolucion.detalle}
                  onChange={(e) => setEvolucion({ ...evolucion, detalle: e.target.value })}
                />
                <CampoArea
                  etiqueta="Productos usados"
                  rows={2}
                  value={evolucion.productos}
                  onChange={(e) => setEvolucion({ ...evolucion, productos: e.target.value })}
                />
                <CampoArea
                  etiqueta="Observaciones"
                  rows={2}
                  value={evolucion.observaciones}
                  onChange={(e) => setEvolucion({ ...evolucion, observaciones: e.target.value })}
                />
              </fieldset>
            )}

            <CampoSelect
              etiqueta="Método de pago"
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value as MetodoPago)}
            >
              {METODOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </CampoSelect>

            <CampoTexto
              etiqueta="Descuento (S/)"
              type="number"
              step="0.01"
              min="0"
              value={descuento}
              onChange={(e) => setDescuento(e.target.value)}
              error={desc > subtotal ? 'Mayor que el subtotal' : undefined}
            />

            <CampoArea etiqueta="Notas (opcional)" rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} />

            {EMISION_ELECTRONICA_HABILITADA ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-morado/30 bg-lila-suave px-3 py-3">
                <input
                  type="checkbox"
                  checked={electronica}
                  onChange={(e) => setElectronica(e.target.checked)}
                  className="mt-0.5 h-5 w-5 accent-[#511f52]"
                />
                <span className="text-sm">
                  <span className="block font-medium text-morado">
                    {electronica ? 'Boleta electrónica (SUNAT)' : 'Boleta interna'}
                  </span>
                  <span className="block text-xs text-plomo/70">
                    {electronica
                      ? 'Se enviará a SUNAT y quedará como pendiente hasta su aceptación.'
                      : 'No se envía a SUNAT. Suma a los ingresos y se puede filtrar aparte en reportes.'}
                  </span>
                </span>
              </label>
            ) : (
              <p className="rounded-lg border border-morado/30 bg-lila-suave px-3 py-3 text-xs text-plomo/70">
                <span className="block font-medium text-morado">Boleta interna</span>
                La boleta electrónica se emite desde el portal de SUNAT, como hasta ahora. Este
                comprobante es el registro interno del estudio.
              </p>
            )}

            <dl className="space-y-1 border-t border-gris pt-3 text-sm">
              <Linea etiqueta="Subtotal" valor={subtotal} />
              {desc > 0 && <Linea etiqueta="Descuento" valor={-desc} />}
              <Linea etiqueta="Total" valor={total} destacado />
            </dl>

            <Boton
              tamaño="grande"
              className="w-full"
              disabled={!puedeRegistrar}
              cargando={registrar.isPending}
              onClick={() => {
                setError(null)
                registrar.mutate()
              }}
            >
              Registrar {electronica ? 'boleta electrónica' : 'boleta interna'}
            </Boton>
          </section>
        </div>
      </div>
    </>
  )
}

function Linea({
  etiqueta,
  valor,
  destacado = false,
}: {
  etiqueta: string
  valor: number
  destacado?: boolean
}) {
  return (
    <div className={`flex justify-between ${destacado ? 'text-base font-semibold text-morado' : ''}`}>
      <dt>{etiqueta}</dt>
      <dd>{money(valor)}</dd>
    </div>
  )
}

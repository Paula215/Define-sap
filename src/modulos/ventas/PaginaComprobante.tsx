import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Boton } from '@/componentes/Boton'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { CampoArea } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { BadgeSunat } from '@/componentes/Badge'
import { fechaHora, money, numeroComprobante } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { anularVenta, obtenerCorreccion, obtenerVenta, obtenerConfigNegocio } from './api'

export function PaginaComprobante() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const esNueva = params.get('nueva') === '1'
  const qc = useQueryClient()
  const [anulando, setAnulando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [errorAnular, setErrorAnular] = useState<string | null>(null)

  const {
    data: venta,
    isPending,
    error,
  } = useQuery({
    queryKey: ['venta', id],
    queryFn: () => obtenerVenta(id),
    enabled: Boolean(id),
  })

  const { data: config } = useQuery({
    queryKey: ['config-negocio'],
    queryFn: obtenerConfigNegocio,
  })

  const { data: correccion } = useQuery({
    queryKey: ['correccion', id],
    queryFn: () => obtenerCorreccion(id),
    enabled: Boolean(venta?.anulada_at),
  })

  const anular = useMutation({
    mutationFn: () => anularVenta(id, motivo),
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ['venta', id] })
      qc.invalidateQueries({ queryKey: ['ventas'] })
      qc.invalidateQueries({ queryKey: ['reportes'] })
      if (v.clienta_id) qc.invalidateQueries({ queryKey: ['ventas-clienta', v.clienta_id] })
      setAnulando(false)
      setMotivo('')
    },
    onError: (e) => setErrorAnular(mensajeError(e)),
  })

  if (isPending) return <Cargando />
  if (error || !venta) return <Aviso tono="error">{mensajeError(error)}</Aviso>

  const electronica = venta.tipo_comprobante === 'electronica'
  const anulada = venta.anulada_at !== null

  return (
    <>
      <div className="no-imprimir mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Boton variante="secundario" onClick={() => navigate('/ventas')}>
            Comprobantes
          </Boton>
          <Boton variante="secundario" onClick={() => navigate('/ventas/nueva')}>
            Nueva venta
          </Boton>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Las electrónicas se dan de baja ante SUNAT (Fase 2), no desde aquí. */}
          {!anulada && !electronica && (
            <Boton
              variante="secundario"
              onClick={() => {
                setErrorAnular(null)
                setAnulando(true)
              }}
            >
              Anular
            </Boton>
          )}
          <Boton onClick={() => window.print()}>Imprimir</Boton>
        </div>
      </div>

      {anulada && (
        <Aviso tono="error" className="no-imprimir mb-5" titulo="Venta anulada">
          <p>
            Anulada el {fechaHora(venta.anulada_at!)}. Motivo: {venta.motivo_anulacion}
          </p>
          <p className="mt-1">No suma a los ingresos.</p>
          {correccion ? (
            <p className="mt-2">
              Corregida con{' '}
              <Link to={`/ventas/${correccion.id}`} className="font-medium underline">
                {numeroComprobante(correccion.serie, correccion.numero)}
              </Link>
              .
            </p>
          ) : (
            <>
              <p className="mt-1">
                Su anotación en la historia de la clienta se conserva y pasará a la venta corregida.
                Si no vas a corregirla (p. ej. se registró dos veces), elimina esa anotación desde
                la ficha.
              </p>
              <Boton className="mt-3" onClick={() => navigate(`/ventas/nueva?desde=${venta.id}`)}>
                Registrar la venta corregida
              </Boton>
            </>
          )}
        </Aviso>
      )}

      {esNueva && !anulada && (
        <Aviso tono="exito" className="no-imprimir mb-5" titulo="Venta registrada">
          {electronica
            ? 'La boleta quedó pendiente de envío a SUNAT. El Agente Define la enviará y el estado se actualizará aquí.'
            : 'Boleta interna registrada. Suma a los ingresos y no se envía a SUNAT.'}
        </Aviso>
      )}

      {/* Comprobante — formato ticket */}
      <article className="mx-auto max-w-sm rounded-xl border border-gris bg-white px-6 py-6 text-sm print:max-w-none print:border-0 print:shadow-none">
        <header className="border-b border-dashed border-gris pb-4 text-center">
          <p className="font-display text-2xl text-morado">Define</p>
          <p className="text-[11px] tracking-widest text-plomo/60 uppercase">Belleza Integral</p>
          {config?.razon_social && <p className="mt-2 text-xs">{config.razon_social}</p>}
          {config?.ruc && <p className="text-xs">RUC {config.ruc}</p>}
          {config?.direccion && <p className="text-xs text-plomo/70">{config.direccion}</p>}

          <p className="mt-3 font-semibold">
            {electronica ? 'BOLETA DE VENTA ELECTRÓNICA' : 'COMPROBANTE INTERNO'}
          </p>
          <p className="font-mono text-base">{numeroComprobante(venta.serie, venta.numero)}</p>
          {anulada && (
            <p className="mt-2 inline-block rounded border-2 border-red-600 px-3 py-0.5 text-base font-bold tracking-widest text-red-600">
              ANULADO
            </p>
          )}
        </header>

        <dl className="space-y-1 border-b border-dashed border-gris py-3 text-xs">
          <div className="flex justify-between">
            <dt className="text-plomo/60">Fecha</dt>
            <dd>{fechaHora(venta.fecha)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-plomo/60">Clienta</dt>
            <dd className="text-right">{venta.clienta_nombre}</dd>
          </div>
          {venta.clienta_dni && (
            <div className="flex justify-between">
              <dt className="text-plomo/60">DNI</dt>
              <dd>{venta.clienta_dni}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-plomo/60">Pago</dt>
            <dd>{venta.metodo_pago}</dd>
          </div>
        </dl>

        <table className="w-full py-3 text-xs">
          <thead>
            <tr className="border-b border-gris text-left text-plomo/60">
              <th className="py-1.5 font-medium">Servicio</th>
              <th className="py-1.5 text-center font-medium">Cant.</th>
              <th className="py-1.5 text-right font-medium">Importe</th>
            </tr>
          </thead>
          <tbody>
            {venta.venta_items.map((i) => (
              <tr key={i.id} className="border-b border-gris/60 last:border-0">
                <td className="py-1.5">{i.descripcion}</td>
                <td className="py-1.5 text-center">{i.cantidad}</td>
                <td className="py-1.5 text-right">{money(i.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="space-y-1 border-t border-dashed border-gris pt-3">
          <Fila etiqueta="Subtotal" valor={money(venta.subtotal)} />
          {Number(venta.descuento) > 0 && (
            <Fila etiqueta="Descuento" valor={`- ${money(venta.descuento)}`} />
          )}
          <Fila etiqueta="TOTAL" valor={money(venta.total)} destacado />
          {/* Al contado, adelanto = total y saldo = 0: no hay nada que detallar. */}
          {Number(venta.saldo) > 0 && (
            <>
              <Fila etiqueta="Adelanto" valor={`- ${money(venta.adelanto)}`} />
              <Fila etiqueta="Saldo pendiente" valor={money(venta.saldo)} destacado />
            </>
          )}
        </dl>

        {venta.notas && <p className="mt-3 text-xs text-plomo/70">{venta.notas}</p>}

        <footer className="mt-4 border-t border-dashed border-gris pt-3 text-center text-[11px] text-plomo/60">
          {/* Nuevo RUS: el total es el valor de venta, sin desglose de IGV. */}
          <p>Monto total sin discriminación de IGV — Régimen Nuevo RUS.</p>
          {electronica && (
            <p className="mt-1">
              Representación impresa de la boleta de venta electrónica. Consulte su comprobante en
              sunat.gob.pe
            </p>
          )}
          <p className="mt-2">¡Gracias por su preferencia!</p>
        </footer>
      </article>

      <div className="no-imprimir mt-5 text-center">
        <span className="text-xs text-plomo/60">Estado SUNAT: </span>
        <BadgeSunat estado={venta.estado_sunat} />
        {venta.sunat_error && (
          <Aviso tono="error" className="mx-auto mt-3 max-w-sm">
            {venta.sunat_error}
          </Aviso>
        )}
      </div>

      <Modal abierto={anulando} titulo="Anular venta" onCerrar={() => setAnulando(false)}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            setErrorAnular(null)
            anular.mutate()
          }}
        >
          {errorAnular && <Aviso tono="error">{errorAnular}</Aviso>}
          <p className="text-sm text-plomo/80">
            {numeroComprobante(venta.serie, venta.numero)} quedará marcada como anulada: conserva su
            número y deja de sumar a los ingresos. Su anotación en la historia de la clienta, con
            sus fotos, se conserva y pasará a la venta corregida que registres después. Esto no se
            puede deshacer.
          </p>
          <CampoArea
            etiqueta="Motivo"
            required
            rows={2}
            placeholder="Ej.: se cobró el servicio equivocado"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <div className="flex justify-end gap-2 border-t border-gris pt-4">
            <Boton variante="secundario" type="button" onClick={() => setAnulando(false)}>
              Cancelar
            </Boton>
            <Boton variante="peligro" type="submit" cargando={anular.isPending}>
              Anular venta
            </Boton>
          </div>
        </form>
      </Modal>
    </>
  )
}

function Fila({
  etiqueta,
  valor,
  destacado = false,
}: {
  etiqueta: string
  valor: string
  destacado?: boolean
}) {
  return (
    <div
      className={`flex justify-between ${destacado ? 'text-base font-bold text-morado' : 'text-xs'}`}
    >
      <dt>{etiqueta}</dt>
      <dd>{valor}</dd>
    </div>
  )
}

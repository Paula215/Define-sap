import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { BadgeEstadoVenta } from '@/componentes/Badge'
import { edad, fecha, money, nombreCompleto, numeroComprobante } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { obtenerClienta, listarVentasDeClienta, tieneAlertaMedica } from './api'
import { FormClienta } from './FormClienta'
import { PanelEvoluciones } from './PanelEvoluciones'

export function FichaClienta() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [editando, setEditando] = useState(false)

  const { data: clienta, isPending, error } = useQuery({
    queryKey: ['clienta', id],
    queryFn: () => obtenerClienta(id),
    enabled: Boolean(id),
  })

  const { data: ventas } = useQuery({
    queryKey: ['ventas-clienta', id],
    queryFn: () => listarVentasDeClienta(id),
    enabled: Boolean(id),
  })

  if (isPending) return <Cargando />
  if (error || !clienta) return <Aviso tono="error">{mensajeError(error)}</Aviso>

  const años = edad(clienta.fecha_nacimiento)

  return (
    <>
      <Encabezado
        titulo={nombreCompleto(clienta)}
        descripcion={`Clienta desde ${fecha(clienta.fecha_registro)}`}
        acciones={
          <>
            <Boton variante="secundario" onClick={() => navigate('/clientas')}>
              Volver
            </Boton>
            <Boton variante="secundario" onClick={() => setEditando(true)}>
              Editar ficha
            </Boton>
            <Boton onClick={() => navigate(`/ventas/nueva?clienta=${clienta.id}`)}>
              Registrar venta
            </Boton>
          </>
        }
      />

      {tieneAlertaMedica(clienta) && (
        <Aviso tono="error" titulo="⚠ Información de salud a considerar" className="mb-5">
          <ul className="mt-1 space-y-0.5">
            {clienta.alergias && (
              <li>
                <strong>Alergias:</strong> {clienta.alergias}
              </li>
            )}
            {clienta.enfermedades && (
              <li>
                <strong>Enfermedades:</strong> {clienta.enfermedades}
              </li>
            )}
            {clienta.medicamentos && (
              <li>
                <strong>Medicamentos:</strong> {clienta.medicamentos}
              </li>
            )}
          </ul>
        </Aviso>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-1">
          <section className="rounded-xl border border-gris bg-white p-4">
            <h2 className="mb-3 font-display text-lg text-morado">Datos</h2>
            <dl className="space-y-2 text-sm">
              <Dato etiqueta="DNI" valor={clienta.dni} />
              <Dato etiqueta="Teléfono" valor={clienta.telefono} />
              <Dato etiqueta="Correo" valor={clienta.correo} />
              <Dato etiqueta="Distrito" valor={clienta.distrito} />
              <Dato
                etiqueta="Nacimiento"
                valor={
                  clienta.fecha_nacimiento
                    ? `${fecha(clienta.fecha_nacimiento)}${años !== null ? ` (${años} años)` : ''}`
                    : null
                }
              />
              <Dato etiqueta="Lugar de nacimiento" valor={clienta.lugar_nacimiento} />
              <Dato etiqueta="Servicio de ingreso" valor={clienta.servicio_ingreso} />
            </dl>
            {clienta.notas && (
              <p className="mt-3 border-t border-gris pt-3 text-sm whitespace-pre-wrap text-plomo/80">
                {clienta.notas}
              </p>
            )}
          </section>

          <section className="rounded-xl border border-gris bg-white p-4">
            <h2 className="mb-3 font-display text-lg text-morado">Comprobantes</h2>
            {!ventas || ventas.length === 0 ? (
              <p className="text-sm text-plomo/60">Todavía no tiene comprobantes.</p>
            ) : (
              <ul className="divide-y divide-gris text-sm">
                {ventas.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2 py-2">
                    <Link to={`/ventas/${v.id}`} className="text-morado hover:underline">
                      <span className="font-mono text-xs">
                        {numeroComprobante(v.serie, v.numero)}
                      </span>
                      <span className="ml-2 text-xs text-plomo/60">{fecha(v.fecha)}</span>
                    </Link>
                    <span className="flex items-center gap-2">
                      {Number(v.saldo) > 0 && (
                        <span className="text-xs font-medium text-amber-700">
                          Saldo {money(v.saldo)}
                        </span>
                      )}
                      <span
                        className={`font-medium ${v.anulada_at ? 'text-plomo/40 line-through' : ''}`}
                      >
                        {money(v.total)}
                      </span>
                      <BadgeEstadoVenta estado_sunat={v.estado_sunat} anulada_at={v.anulada_at} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-dashed border-gris bg-white/60 p-4 text-sm text-plomo/55">
            <p className="font-medium text-plomo/70">Próximamente</p>
            <p className="mt-1">
              Fotos antes/después, consentimientos firmados, paquetes y próximas citas se incorporan en
              las siguientes fases.
            </p>
          </section>
        </div>

        <div className="lg:col-span-2">
          <PanelEvoluciones clientaId={clienta.id} />
        </div>
      </div>

      <Modal abierto={editando} titulo="Editar ficha" onCerrar={() => setEditando(false)}>
        <FormClienta
          clienta={clienta}
          onGuardado={() => setEditando(false)}
          onCancelar={() => setEditando(false)}
        />
      </Modal>
    </>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor?: string | null }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-plomo/60">{etiqueta}</dt>
      <dd className="text-right font-medium">{valor?.trim() ? valor : '—'}</dd>
    </div>
  )
}

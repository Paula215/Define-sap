import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Boton } from '@/componentes/Boton'
import { Aviso } from '@/componentes/Aviso'
import { fechaHora, fechaLarga, hora } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import {
  cambiarEstadoCita,
  enlaceWhatsApp,
  procesarPendientes,
  reintentarRecordatorio,
  telefonoDe,
  type Cita,
  type EstadoCita,
  type Integraciones,
} from './api'
import { BadgeCita } from './BadgeCita'

const RECORDATORIOS: Record<string, string> = {
  confirmacion: 'Confirmación',
  '24h': '24 horas antes',
  '3h': '3 horas antes',
}

export function DetalleCita({
  cita: c,
  integraciones,
  onEditar,
}: {
  cita: Cita
  integraciones?: Integraciones
  onEditar: () => void
}) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [cancelando, setCancelando] = useState(false)

  const accion = useMutation({
    mutationFn: (tarea: () => Promise<void>) => tarea(),
    onSuccess: () => {
      setCancelando(false)
      const refrescar = () => {
        qc.invalidateQueries({ queryKey: ['citas'] })
        qc.invalidateQueries({ queryKey: ['citas-clienta'] })
      }
      refrescar()
      void procesarPendientes().then(refrescar)
    },
  })
  const pasarA = (estado: EstadoCita) => accion.mutate(() => cambiarEstadoCita(c.id, estado))

  const abierta = c.estado === 'agendada' || c.estado === 'confirmada'
  const whatsapp = enlaceWhatsApp(c)
  const telefono = telefonoDe(c)

  return (
    <div className="space-y-4 text-sm">
      {accion.error && <Aviso tono="error">{mensajeError(accion.error)}</Aviso>}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-base font-medium first-letter:uppercase">{fechaLarga(c.fecha)}</p>
          <p>
            {hora(c.hora)} · {c.duracion_min} min
          </p>
          {c.servicio && <p className="mt-1">{c.servicio}</p>}
          {telefono && <p className="text-plomo/70">{telefono}</p>}
          {c.clienta_id && (
            <Link to={`/clientas/${c.clienta_id}`} className="text-morado hover:underline">
              Ver ficha
            </Link>
          )}
        </div>
        <BadgeCita estado={c.estado} />
      </div>

      {c.notas && <p className="rounded-lg bg-hueso p-3 whitespace-pre-wrap">{c.notas}</p>}

      <div className="flex flex-wrap gap-2">
        {c.estado === 'agendada' && (
          <Boton
            variante="secundario"
            disabled={accion.isPending}
            onClick={() => pasarA('confirmada')}
          >
            Confirmar
          </Boton>
        )}
        {abierta && (
          <Boton disabled={accion.isPending} onClick={() => pasarA('atendida')}>
            Marcar atendida
          </Boton>
        )}
        {c.estado === 'atendida' && (
          <Boton
            onClick={() =>
              navigate(`/ventas/nueva${c.clienta_id ? `?clienta=${c.clienta_id}` : ''}`)
            }
          >
            Registrar venta
          </Boton>
        )}
        {!abierta && (
          <Boton
            variante="secundario"
            disabled={accion.isPending}
            onClick={() => pasarA('agendada')}
          >
            Volver a agendada
          </Boton>
        )}
        {abierta && (
          <Boton variante="secundario" onClick={onEditar}>
            Editar
          </Boton>
        )}
        {abierta && whatsapp && (
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg border border-morado/30 px-4 py-2 font-medium text-morado hover:bg-lila-suave"
          >
            Escribir por WhatsApp
          </a>
        )}
        {abierta && (
          <Boton variante="texto" onClick={() => setCancelando(true)}>
            Cancelar cita
          </Boton>
        )}
      </div>

      {cancelando && (
        <Aviso tono="alerta" titulo="¿Cancelar esta cita?">
          <p>Se quita de Google Calendar y no se envían más recordatorios.</p>
          <div className="mt-3 flex gap-2">
            <Boton
              variante="peligro"
              cargando={accion.isPending}
              onClick={() => pasarA('cancelada')}
            >
              Sí, cancelar
            </Boton>
            <Boton variante="secundario" onClick={() => setCancelando(false)}>
              No
            </Boton>
          </div>
        </Aviso>
      )}

      <section className="border-t border-gris pt-3">
        <h3 className="mb-2 text-base">Recordatorios por WhatsApp</h3>
        {integraciones && !integraciones.whatsapp && (
          <p className="mb-2 text-xs text-amber-800">
            El envío automático todavía no está configurado.
          </p>
        )}
        {c.recordatorios.length === 0 ? (
          <p className="text-plomo/60">Esta cita no tiene recordatorios.</p>
        ) : (
          <ul className="space-y-2">
            {c.recordatorios.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3">
                <div>
                  <p>{RECORDATORIOS[r.tipo]}</p>
                  <p className="text-xs text-plomo/60">
                    {r.estado === 'enviado' && r.enviado_at
                      ? `Enviado el ${fechaHora(r.enviado_at)}`
                      : r.estado === 'pendiente'
                        ? `Programado para el ${fechaHora(r.programado_para)}`
                        : r.estado === 'enviando'
                          ? 'Enviando…'
                          : r.estado === 'cancelado'
                            ? (r.error ?? 'No se enviará')
                            : null}
                  </p>
                  {r.estado === 'fallido' && <p className="text-xs text-red-700">{r.error}</p>}
                </div>
                {r.estado === 'fallido' && abierta && (
                  <Boton
                    variante="secundario"
                    disabled={accion.isPending}
                    onClick={() => accion.mutate(() => reintentarRecordatorio(r.id))}
                  >
                    Reintentar
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-t border-gris pt-3">
        <h3 className="mb-1 text-base">Google Calendar</h3>
        {integraciones && !integraciones.calendario ? (
          <p className="text-xs text-amber-800">La sincronización todavía no está configurada.</p>
        ) : c.gcal_estado === 'sincronizado' ? (
          <p className="text-plomo/70">
            {c.estado === 'cancelada' ? 'Evento retirado del calendario.' : 'Evento al día.'}
          </p>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <p className={c.gcal_estado === 'error' ? 'text-red-700' : 'text-plomo/70'}>
              {c.gcal_error ?? 'Por sincronizar; se reintenta cada pocos minutos.'}
            </p>
            <Boton
              variante="secundario"
              cargando={accion.isPending}
              onClick={() => accion.mutate(procesarPendientes)}
            >
              Reintentar
            </Boton>
          </div>
        )}
      </section>
    </div>
  )
}

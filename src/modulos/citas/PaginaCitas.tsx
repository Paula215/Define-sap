import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { diaCorto, fecha, fechaLarga, hora, hoyISO, lunesDe, sumarDias } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { estadoIntegraciones, listarCitas, type Cita } from './api'
import { BadgeCita } from './BadgeCita'
import { DetalleCita } from './DetalleCita'
import { FormCita } from './FormCita'

/** Agenda por semana. En el celular se ve un día a la vez. */
export function PaginaCitas() {
  const [params, setParams] = useSearchParams()
  const [dia, setDia] = useState(params.get('fecha') || hoyISO())
  // ?clienta=<id>: viene de la ficha con el formulario abierto.
  const [agendando, setAgendando] = useState(params.has('clienta'))
  const [editando, setEditando] = useState<Cita | null>(null)
  const [abierta, setAbierta] = useState<string | null>(null)

  const lunes = lunesDe(dia)
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))

  const { data: citas, isPending, error } = useQuery({
    queryKey: ['citas', lunes, dias[6]],
    queryFn: () => listarCitas(lunes, dias[6]),
    // Los envíos ocurren en el servidor: se refresca para mostrar su resultado.
    refetchInterval: 60_000,
  })
  const { data: integraciones } = useQuery({
    queryKey: ['integraciones'],
    queryFn: estadoIntegraciones,
    staleTime: 10 * 60_000,
  })

  const detalle = citas?.find((c) => c.id === abierta)
  const de = (d: string) => (citas ?? []).filter((c) => c.fecha === d)
  const conProblemas = (citas ?? []).filter((c) => conError(c))

  const cerrarFormulario = () => {
    setAgendando(false)
    setEditando(null)
    setParams({}, { replace: true })
  }

  return (
    <>
      <Encabezado
        titulo="Citas"
        descripcion={`Semana del ${fecha(lunes)} al ${fecha(dias[6])}`}
        acciones={<Boton onClick={() => setAgendando(true)}>Nueva cita</Boton>}
      />

      {error && (
        <Aviso tono="error" className="mb-4">
          {mensajeError(error)}
        </Aviso>
      )}
      {conProblemas.length > 0 && (
        <Aviso tono="error" className="mb-4" titulo="Hay envíos que fallaron">
          {conProblemas.map((c) => (
            <button
              key={c.id}
              type="button"
              className="mr-3 underline"
              onClick={() => setAbierta(c.id)}
            >
              {fecha(c.fecha)} {c.clienta_nombre}
            </button>
          ))}
        </Aviso>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Boton
          variante="secundario"
          aria-label="Semana anterior"
          onClick={() => setDia(sumarDias(dia, -7))}
        >
          ‹
        </Boton>
        <Boton variante="secundario" onClick={() => setDia(hoyISO())}>
          Hoy
        </Boton>
        <Boton
          variante="secundario"
          aria-label="Semana siguiente"
          onClick={() => setDia(sumarDias(dia, 7))}
        >
          ›
        </Boton>
        <input
          type="date"
          aria-label="Ir a una fecha"
          value={dia}
          onChange={(e) => e.target.value && setDia(e.target.value)}
          className="rounded-lg border border-gris bg-white px-3 py-1.5 text-sm"
        />
      </div>

      {/* Selector de día — celular */}
      <div className="mb-4 grid grid-cols-7 gap-1 lg:hidden">
        {dias.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={d === dia}
            onClick={() => setDia(d)}
            className={`rounded-lg py-2 text-center text-xs ${
              d === dia ? 'bg-morado text-white' : 'border border-gris bg-white'
            }`}
          >
            <span className="block capitalize">{diaCorto(d)}</span>
            <span className={`block text-base ${d === hoyISO() ? 'font-bold' : ''}`}>
              {Number(d.slice(8))}
            </span>
            <span className="block h-3 leading-3">
              {de(d).some((c) => c.estado !== 'cancelada') ? '•' : ''}
            </span>
          </button>
        ))}
      </div>

      {isPending ? (
        <Cargando />
      ) : (
        <div className="grid gap-2 lg:grid-cols-7">
          {dias.map((d) => (
            <section
              key={d}
              className={`rounded-xl border bg-white p-2 lg:min-h-80 ${d === dia ? '' : 'hidden lg:block'} ${
                d === hoyISO() ? 'border-morado' : 'border-gris'
              }`}
            >
              <h2 className="mb-2 px-1 text-sm">
                <span className="first-letter:uppercase lg:hidden">{fechaLarga(d)}</span>
                <span className="hidden capitalize lg:inline">
                  {diaCorto(d)} {Number(d.slice(8))}
                </span>
              </h2>
              {de(d).length === 0 && (
                <p className="px-1 py-3 text-xs text-plomo/50">Sin citas</p>
              )}
              <ul className="space-y-2">
                {de(d).map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setAbierta(c.id)}
                      className={`w-full rounded-lg border border-gris p-2 text-left text-sm hover:bg-lila-suave ${
                        c.estado === 'cancelada' ? 'opacity-50' : ''
                      }`}
                    >
                      <span className="block font-semibold text-morado">{hora(c.hora)}</span>
                      <span className="block break-words">{c.clienta_nombre}</span>
                      {c.servicio && (
                        <span className="block text-xs text-plomo/60">{c.servicio}</span>
                      )}
                      <span className="mt-1 block">
                        <BadgeCita estado={c.estado} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        abierto={agendando || editando !== null}
        titulo={editando ? 'Editar cita' : 'Nueva cita'}
        onCerrar={cerrarFormulario}
      >
        <FormCita
          cita={editando ?? undefined}
          fecha={dia < hoyISO() ? hoyISO() : dia}
          clientaId={params.get('clienta')}
          onGuardada={(f) => {
            setDia(f)
            cerrarFormulario()
          }}
          onCancelar={cerrarFormulario}
        />
      </Modal>

      <Modal
        abierto={Boolean(detalle)}
        titulo={detalle?.clienta_nombre ?? ''}
        onCerrar={() => setAbierta(null)}
        ancho="max-w-lg"
      >
        {detalle && (
          <DetalleCita
            cita={detalle}
            integraciones={integraciones}
            onEditar={() => {
              setAbierta(null)
              setEditando(detalle)
            }}
          />
        )}
      </Modal>
    </>
  )
}

/** Lo que recepción tiene que resolver: solo en citas que siguen en pie. */
function conError(c: Cita): boolean {
  return (
    c.gcal_estado === 'error' ||
    (['agendada', 'confirmada'].includes(c.estado) &&
      c.recordatorios.some((r) => r.estado === 'fallido'))
  )
}

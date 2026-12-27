import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Boton } from '@/componentes/Boton'
import { CampoArea, CampoTexto } from '@/componentes/Campos'
import { Aviso } from '@/componentes/Aviso'
import { hora, hoyISO } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { SelectorClienta } from '@/modulos/ventas/SelectorClienta'
import { listarServicios } from '@/modulos/servicios/api'
import { guardarCita, listarCitas, procesarPendientes, seCruzan, type Cita } from './api'

type Props = {
  cita?: Cita
  /** Valores iniciales de una cita nueva. */
  fecha?: string
  clientaId?: string | null
  onGuardada: (fecha: string) => void
  onCancelar: () => void
}

export function FormCita({ cita, fecha, clientaId, onGuardada, onCancelar }: Props) {
  const qc = useQueryClient()
  const idForm = useId()
  const [clienta, setClienta] = useState<string | null>(cita?.clienta_id ?? clientaId ?? null)
  const [f, setF] = useState({
    nombre: cita?.clienta_nombre ?? '',
    telefono: cita?.clienta_telefono ?? '',
    fecha: cita?.fecha ?? fecha ?? hoyISO(),
    hora: cita?.hora.slice(0, 5) ?? '',
    duracion: String(cita?.duracion_min ?? 60),
    servicio: cita?.servicio ?? '',
    notas: cita?.notas ?? '',
    recordatorios: cita?.recordatorios_activos ?? true,
  })
  const set = (campo: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [campo]: e.target.value })

  const { data: servicios } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })
  const { data: delDia } = useQuery({
    queryKey: ['citas', f.fecha, f.fecha],
    queryFn: () => listarCitas(f.fecha, f.fecha),
    enabled: Boolean(f.fecha),
  })
  // Solo avisa: el estudio puede atender a dos clientas a la vez.
  const cruces = f.hora
    ? (delDia ?? []).filter(
        (c) =>
          c.id !== cita?.id &&
          c.estado !== 'cancelada' &&
          seCruzan(c, { hora: f.hora, duracion_min: Number(f.duracion) || 0 }),
      )
    : []
  const enPasado = Boolean(f.fecha && f.hora) && new Date(`${f.fecha}T${f.hora}`) < new Date()

  const guardar = useMutation({
    mutationFn: () =>
      guardarCita({
        id: cita?.id,
        clienta_id: clienta,
        // Con ficha, la base copia el nombre de la ficha.
        clienta_nombre: f.nombre.trim(),
        clienta_telefono: clienta ? null : f.telefono.trim() || null,
        fecha: f.fecha,
        hora: f.hora,
        duracion_min: Number(f.duracion),
        servicio: f.servicio.trim() || null,
        notas: f.notas.trim() || null,
        recordatorios_activos: f.recordatorios,
      }),
    onSuccess: () => {
      const refrescar = () => {
        qc.invalidateQueries({ queryKey: ['citas'] })
        qc.invalidateQueries({ queryKey: ['citas-clienta'] })
      }
      refrescar()
      void procesarPendientes().then(refrescar)
      onGuardada(f.fecha)
    },
  })

  return (
    <div className="space-y-4">
      {guardar.error && <Aviso tono="error">{mensajeError(guardar.error)}</Aviso>}

      {/* Fuera del <form>: el selector abre otro formulario para crear fichas. */}
      <div>
        <span className="mb-1 block text-sm font-medium">Clienta</span>
        <SelectorClienta
          clientaId={clienta}
          onSeleccionar={(c) => {
            setClienta(c?.id ?? null)
            setF({ ...f, nombre: c?.nombre ?? '' })
          }}
          placeholder="Buscar clienta con ficha…"
          sinCoincidencias="Sin coincidencias. Escribe su nombre abajo o crea su ficha con «+ Nueva»."
        />
      </div>

      <form
        id={idForm}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          guardar.mutate()
        }}
      >
        {!clienta && (
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoTexto
              etiqueta="Nombre (sin ficha)"
              required
              value={f.nombre}
              onChange={set('nombre')}
            />
            <CampoTexto
              etiqueta="Celular"
              type="tel"
              value={f.telefono}
              onChange={set('telefono')}
              ayuda="Para enviarle los recordatorios."
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <CampoTexto
              etiqueta="Fecha"
              type="date"
              required
              value={f.fecha}
              onChange={set('fecha')}
            />
          </div>
          <CampoTexto etiqueta="Hora" type="time" required value={f.hora} onChange={set('hora')} />
          <CampoTexto
            etiqueta="Duración (min)"
            type="number"
            required
            min="5"
            max="720"
            step="5"
            value={f.duracion}
            onChange={set('duracion')}
          />
        </div>

        {cruces.length > 0 && (
          <Aviso tono="alerta" titulo="Se cruza con otra cita">
            {cruces.map((c) => `${hora(c.hora)} ${c.clienta_nombre}`).join(' · ')}
          </Aviso>
        )}
        {enPasado && (
          <Aviso tono="alerta">Esa hora ya pasó: no se enviarán recordatorios.</Aviso>
        )}

        <CampoTexto
          etiqueta="Servicio"
          list={`${idForm}-servicios`}
          value={f.servicio}
          onChange={set('servicio')}
        />
        <datalist id={`${idForm}-servicios`}>
          {servicios
            ?.filter((s) => s.activo)
            .map((s) => <option key={s.id} value={s.descripcion} />)}
        </datalist>
        <CampoArea
          etiqueta="Notas"
          rows={2}
          value={f.notas}
          onChange={set('notas')}
          ayuda="Solo se ven aquí: no se copian a Google Calendar."
        />

        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-morado"
            checked={f.recordatorios}
            onChange={(e) => setF({ ...f, recordatorios: e.target.checked })}
          />
          Enviar recordatorios por WhatsApp
        </label>

        <div className="flex justify-end gap-2 border-t border-gris pt-4">
          <Boton variante="secundario" type="button" onClick={onCancelar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={guardar.isPending}>
            {cita ? 'Guardar cambios' : 'Agendar'}
          </Boton>
        </div>
      </form>
    </div>
  )
}

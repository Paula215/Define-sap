import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Boton } from '@/componentes/Boton'
import { CampoTexto, CampoArea } from '@/componentes/Campos'
import { Aviso } from '@/componentes/Aviso'
import { mensajeError } from '@/lib/errores'
import { guardarClienta, type Clienta } from './api'

type Props = {
  clienta?: Clienta
  onGuardado: (clienta: Clienta) => void
  onCancelar: () => void
}

/** Alta y edición de la ficha de una clienta. */
export function FormClienta({ clienta, onGuardado, onCancelar }: Props) {
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({
    nombre: clienta?.nombre ?? '',
    apellido: clienta?.apellido ?? '',
    dni: clienta?.dni ?? '',
    fecha_nacimiento: clienta?.fecha_nacimiento ?? '',
    lugar_nacimiento: clienta?.lugar_nacimiento ?? '',
    servicio_ingreso: clienta?.servicio_ingreso ?? '',
    correo: clienta?.correo ?? '',
    telefono: clienta?.telefono ?? '',
    distrito: clienta?.distrito ?? '',
    alergias: clienta?.alergias ?? '',
    enfermedades: clienta?.enfermedades ?? '',
    medicamentos: clienta?.medicamentos ?? '',
    notas: clienta?.notas ?? '',
  })

  const set = (campo: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [campo]: e.target.value })

  const guardar = useMutation({
    mutationFn: () =>
      guardarClienta({
        id: clienta?.id,
        nombre: f.nombre.trim(),
        apellido: f.apellido.trim(),
        dni: f.dni.trim() || null,
        fecha_nacimiento: f.fecha_nacimiento || null,
        lugar_nacimiento: f.lugar_nacimiento.trim() || null,
        servicio_ingreso: f.servicio_ingreso.trim() || null,
        correo: f.correo.trim() || null,
        telefono: f.telefono.trim() || null,
        distrito: f.distrito.trim() || null,
        alergias: f.alergias.trim() || null,
        enfermedades: f.enfermedades.trim() || null,
        medicamentos: f.medicamentos.trim() || null,
        notas: f.notas.trim() || null,
      }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['clientas'] })
      qc.invalidateQueries({ queryKey: ['clienta', c.id] })
      onGuardado(c)
    },
    onError: (e) =>
      setError(
        // El DNI es la única columna única de clientas.
        (e as { code?: string }).code === '23505'
          ? 'Ya hay una clienta registrada con ese DNI.'
          : mensajeError(e),
      ),
  })

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault()
        setError(null)
        guardar.mutate()
      }}
    >
      {error && <Aviso tono="error">{error}</Aviso>}

      <section className="space-y-4">
        <h3 className="text-sm font-semibold tracking-wide text-morado uppercase">Datos personales</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto etiqueta="Nombre" required value={f.nombre} onChange={set('nombre')} />
          <CampoTexto etiqueta="Apellidos" value={f.apellido} onChange={set('apellido')} />
          <CampoTexto
            etiqueta="DNI"
            inputMode="numeric"
            maxLength={8}
            pattern="[0-9]{8}"
            title="El DNI tiene 8 dígitos."
            value={f.dni}
            onChange={set('dni')}
          />
          <CampoTexto
            etiqueta="Fecha de nacimiento"
            type="date"
            value={f.fecha_nacimiento}
            onChange={set('fecha_nacimiento')}
          />
          <CampoTexto
            etiqueta="Lugar de nacimiento"
            value={f.lugar_nacimiento}
            onChange={set('lugar_nacimiento')}
          />
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-semibold tracking-wide text-morado uppercase">Contacto</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            etiqueta="Teléfono"
            type="tel"
            inputMode="tel"
            value={f.telefono}
            onChange={set('telefono')}
            ayuda="Se usará para los recordatorios de citas."
          />
          <CampoTexto etiqueta="Correo" type="email" value={f.correo} onChange={set('correo')} />
          <CampoTexto etiqueta="Distrito" value={f.distrito} onChange={set('distrito')} />
          <CampoTexto
            etiqueta="Servicio de ingreso"
            value={f.servicio_ingreso}
            onChange={set('servicio_ingreso')}
            ayuda="Con qué servicio llegó al estudio."
          />
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-semibold tracking-wide text-morado uppercase">
          Información de salud
        </h3>
        <p className="-mt-2 text-xs text-plomo/60">
          Estos datos aparecen como alerta en la ficha antes de atender.
        </p>
        <CampoArea etiqueta="Alergias" rows={2} value={f.alergias} onChange={set('alergias')} />
        <CampoArea
          etiqueta="Enfermedades"
          rows={2}
          value={f.enfermedades}
          onChange={set('enfermedades')}
        />
        <CampoArea
          etiqueta="Medicamentos"
          rows={2}
          value={f.medicamentos}
          onChange={set('medicamentos')}
        />
        <CampoArea etiqueta="Notas" rows={2} value={f.notas} onChange={set('notas')} />
      </section>

      <div className="flex justify-end gap-2 border-t border-gris pt-4">
        <Boton variante="secundario" type="button" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" cargando={guardar.isPending}>
          Guardar ficha
        </Boton>
      </div>
    </form>
  )
}

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Boton } from '@/componentes/Boton'
import { CampoArea, CampoTexto } from '@/componentes/Campos'
import { Cargando } from '@/componentes/Cargando'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { fecha, hoyISO, nombreCompleto } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import type { Clienta } from '@/modulos/clientas/api'
import { listarServicios } from '@/modulos/servicios/api'
import { obtenerConfigNegocio } from '@/modulos/ventas/api'
import { LienzoFirma } from './LienzoFirma'
import { guardarConsentimiento, listarConsentimientos } from './api'

/** Consentimientos firmados de una clienta, dentro de su ficha. */
export function PanelConsentimientos({ clienta }: { clienta: Clienta }) {
  const [creando, setCreando] = useState(false)
  const { data, error } = useQuery({
    queryKey: ['consentimientos', clienta.id],
    queryFn: () => listarConsentimientos(clienta.id),
  })
  const { data: config, error: errorConfig } = useQuery({
    queryKey: ['config-negocio'],
    queryFn: obtenerConfigNegocio,
  })

  return (
    <section className="rounded-xl border border-gris bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg text-morado">Consentimientos</h2>
        <Boton variante="texto" onClick={() => setCreando(true)}>
          + Nuevo
        </Boton>
      </div>

      {error && <Aviso tono="error">{mensajeError(error)}</Aviso>}
      {data?.length === 0 && (
        <p className="text-sm text-plomo/60">No tiene consentimientos firmados.</p>
      )}
      <ul className="divide-y divide-gris text-sm">
        {data?.map((c) => (
          <li key={c.id}>
            <Link to={`/consentimientos/${c.id}`} className="block py-2 hover:bg-lila-suave">
              <span className="font-medium text-morado">{fecha(c.fecha)}</span>
              <span className="block truncate text-xs text-plomo/60">{c.texto}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Modal
        abierto={creando}
        titulo="Consentimiento informado"
        onCerrar={() => setCreando(false)}
        ancho="max-w-3xl"
      >
        {config ? (
          <FormConsentimiento
            clienta={clienta}
            plantilla={config.texto_consentimiento}
            onCerrar={() => setCreando(false)}
          />
        ) : errorConfig ? (
          <Aviso tono="error">{mensajeError(errorConfig)}</Aviso>
        ) : (
          <Cargando />
        )}
      </Modal>
    </section>
  )
}

function FormConsentimiento({
  clienta,
  plantilla,
  onCerrar,
}: {
  clienta: Clienta
  plantilla: string
  onCerrar: () => void
}) {
  const qc = useQueryClient()
  const [servicio, setServicio] = useState('')
  const [editado, setEditado] = useState<string | null>(null)
  const [lienzo, setLienzo] = useState<HTMLCanvasElement | null>(null)

  const { data: servicios } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })

  // Mientras no se edite a mano, el texto sigue al servicio elegido.
  const datos: Record<string, string> = {
    clienta: nombreCompleto(clienta),
    dni: clienta.dni ?? '__________',
    servicio: servicio.trim() || '__________',
    fecha: fecha(hoyISO()),
  }
  const texto = editado ?? plantilla.replace(/\{(\w+)\}/g, (todo, clave) => datos[clave] ?? todo)

  const guardar = useMutation({
    mutationFn: async () => {
      const firma = await new Promise<Blob | null>((r) => lienzo!.toBlob(r, 'image/png'))
      if (!firma) throw new Error('No se pudo leer la firma. Vuelve a firmar.')
      return guardarConsentimiento({
        clienta: { id: clienta.id, nombre: nombreCompleto(clienta), dni: clienta.dni },
        texto: texto.trim(),
        firma,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['consentimientos', clienta.id] })
      onCerrar()
    },
  })

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        guardar.mutate()
      }}
    >
      {guardar.error && <Aviso tono="error">{mensajeError(guardar.error)}</Aviso>}
      <CampoTexto
        etiqueta="Tratamiento"
        required
        list="servicios-consentimiento"
        value={servicio}
        disabled={editado !== null}
        onChange={(e) => setServicio(e.target.value)}
        ayuda={editado !== null ? 'Ya editaste el texto a mano: cámbialo ahí.' : undefined}
      />
      <datalist id="servicios-consentimiento">
        {servicios?.filter((s) => s.activo).map((s) => <option key={s.id} value={s.descripcion} />)}
      </datalist>
      <CampoArea
        etiqueta="Texto"
        required
        rows={12}
        value={texto}
        onChange={(e) => setEditado(e.target.value)}
      />
      <LienzoFirma onCambio={setLienzo} />
      <p className="text-xs text-plomo/60">
        Una vez guardado, el consentimiento no se puede modificar ni eliminar.
      </p>
      <div className="flex justify-end gap-2 border-t border-gris pt-4">
        <Boton variante="secundario" type="button" onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={!lienzo} cargando={guardar.isPending}>
          Guardar consentimiento
        </Boton>
      </div>
    </form>
  )
}

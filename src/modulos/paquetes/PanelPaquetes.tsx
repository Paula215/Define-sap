import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Boton } from '@/componentes/Boton'
import { CampoSelect, CampoTexto } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { fecha, hoyISO, money, numeroComprobante } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { listarServicios } from '@/modulos/servicios/api'
import { listarVentasDeClienta } from '@/modulos/clientas/api'
import { devolverSesion, guardarPaquete, listarPaquetes, usarSesion, type Paquete } from './api'

const ESTADOS: Record<string, { texto: string; clase: string }> = {
  activo: { texto: 'Activo', clase: 'bg-green-100 text-green-800' },
  agotado: { texto: 'Agotado', clase: 'bg-gris text-plomo' },
  vencido: { texto: 'Vencido', clase: 'bg-red-100 text-red-800' },
}

/** Paquetes de sesiones de una clienta, dentro de su ficha. */
export function PanelPaquetes({ clientaId }: { clientaId: string }) {
  const [editando, setEditando] = useState<Paquete | 'nuevo' | null>(null)
  const [abierto, setAbierto] = useState<string | null>(null)

  const { data: paquetes, error } = useQuery({
    queryKey: ['paquetes', clientaId],
    queryFn: () => listarPaquetes(clientaId),
  })
  // Se busca en la lista para que el detalle refleje cada sesión registrada.
  const detalle = paquetes?.find((p) => p.id === abierto)

  return (
    <section className="rounded-xl border border-gris bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg text-morado">Paquetes</h2>
        <Boton variante="texto" onClick={() => setEditando('nuevo')}>
          + Nuevo
        </Boton>
      </div>

      {error && <Aviso tono="error">{mensajeError(error)}</Aviso>}
      {paquetes?.length === 0 && (
        <p className="text-sm text-plomo/60">No tiene paquetes de sesiones.</p>
      )}

      <ul className="space-y-3">
        {paquetes?.map((p) => {
          const e = ESTADOS[p.estado]
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setAbierto(p.id)}
                className="w-full rounded-lg border border-gris p-3 text-left hover:bg-lila-suave"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium">{p.nombre}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${e?.clase}`}>
                    {e?.texto}
                  </span>
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-gris">
                  <span
                    className="block h-full bg-morado"
                    style={{ width: `${(p.sesiones_usadas / p.sesiones_total) * 100}%` }}
                  />
                </span>
                <span className="mt-1.5 block text-xs text-plomo/70">
                  Quedan <strong>{p.sesiones_total - p.sesiones_usadas}</strong> de{' '}
                  {p.sesiones_total} sesiones
                  {p.vencimiento && ` · Vence ${fecha(p.vencimiento)}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <Modal
        abierto={editando !== null}
        titulo={editando === 'nuevo' ? 'Nuevo paquete' : 'Editar paquete'}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <FormPaquete
            clientaId={clientaId}
            paquete={editando === 'nuevo' ? undefined : editando}
            onCerrar={() => setEditando(null)}
          />
        )}
      </Modal>

      <Modal
        abierto={Boolean(detalle)}
        titulo={detalle?.nombre ?? ''}
        onCerrar={() => setAbierto(null)}
        ancho="max-w-lg"
      >
        {detalle && (
          <DetallePaquete
            paquete={detalle}
            onEditar={() => {
              setAbierto(null)
              setEditando(detalle)
            }}
          />
        )}
      </Modal>
    </section>
  )
}

function DetallePaquete({ paquete: p, onEditar }: { paquete: Paquete; onEditar: () => void }) {
  const qc = useQueryClient()
  const [dia, setDia] = useState(hoyISO())
  const [nota, setNota] = useState('')
  const [quitando, setQuitando] = useState<string | null>(null)
  const refrescar = () => qc.invalidateQueries({ queryKey: ['paquetes', p.clienta_id] })

  const usar = useMutation({
    mutationFn: () => usarSesion(p.id, dia, nota),
    onSuccess: () => {
      setNota('')
      return refrescar()
    },
  })
  const devolver = useMutation({
    mutationFn: devolverSesion,
    onSuccess: () => {
      setQuitando(null)
      return refrescar()
    },
  })
  const error = usar.error ?? devolver.error

  return (
    <div className="space-y-4 text-sm">
      {error && <Aviso tono="error">{mensajeError(error)}</Aviso>}
      {p.ventas?.anulada_at && (
        <Aviso tono="alerta">
          La venta de este paquete está anulada. Edítalo para enlazarlo a la venta corregida.
        </Aviso>
      )}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p>
            Quedan <strong>{p.sesiones_total - p.sesiones_usadas}</strong> de {p.sesiones_total}{' '}
            sesiones
          </p>
          <p className="text-plomo/70">
            Comprado el {fecha(p.fecha_compra)}
            {p.vencimiento && ` · Vence ${fecha(p.vencimiento)}`}
          </p>
          {p.servicios && <p className="text-plomo/70">{p.servicios.descripcion}</p>}
          {p.ventas && (
            <Link to={`/ventas/${p.ventas.id}`} className="text-morado hover:underline">
              {numeroComprobante(p.ventas.serie, p.ventas.numero)}
            </Link>
          )}
        </div>
        <Boton variante="texto" onClick={onEditar}>
          Editar
        </Boton>
      </div>

      {p.estado !== 'agotado' && (
        <form
          className="space-y-3 rounded-lg bg-lila-suave p-3"
          onSubmit={(e) => {
            e.preventDefault()
            usar.mutate()
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoTexto
              etiqueta="Fecha de la sesión"
              type="date"
              required
              max={hoyISO()}
              value={dia}
              onChange={(e) => setDia(e.target.value)}
            />
            <CampoTexto etiqueta="Nota" value={nota} onChange={(e) => setNota(e.target.value)} />
          </div>
          <Boton type="submit" className="w-full" cargando={usar.isPending}>
            Usar una sesión
          </Boton>
        </form>
      )}

      <div>
        <p className="mb-1 font-medium text-morado">Sesiones usadas</p>
        {p.paquete_consumos.length === 0 ? (
          <p className="text-plomo/60">Ninguna registrada.</p>
        ) : (
          <ul className="divide-y divide-gris">
            {p.paquete_consumos.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  {fecha(c.fecha)}
                  {c.nota && <span className="ml-2 text-plomo/60">{c.nota}</span>}
                </span>
                {quitando === c.id ? (
                  <span className="flex shrink-0 gap-1">
                    <Boton
                      variante="peligro"
                      cargando={devolver.isPending}
                      onClick={() => devolver.mutate(c.id)}
                    >
                      Sí, devolver
                    </Boton>
                    <Boton variante="texto" onClick={() => setQuitando(null)}>
                      No
                    </Boton>
                  </span>
                ) : (
                  <Boton variante="texto" onClick={() => setQuitando(c.id)}>
                    Devolver
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function FormPaquete({
  clientaId,
  paquete,
  onCerrar,
}: {
  clientaId: string
  paquete?: Paquete
  onCerrar: () => void
}) {
  const qc = useQueryClient()
  const [f, setF] = useState({
    nombre: paquete?.nombre ?? '',
    servicio_id: paquete?.servicio_id ?? '',
    sesiones_total: String(paquete?.sesiones_total ?? ''),
    sesiones_usadas: '0',
    fecha_compra: paquete?.fecha_compra ?? hoyISO(),
    vencimiento: paquete?.vencimiento ?? '',
    venta_id: paquete?.venta_id ?? '',
  })
  const set = (campo: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [campo]: e.target.value })

  const { data: servicios } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })
  const { data: ventas } = useQuery({
    queryKey: ['ventas-clienta', clientaId],
    queryFn: () => listarVentasDeClienta(clientaId),
  })

  const guardar = useMutation({
    mutationFn: () =>
      guardarPaquete({
        id: paquete?.id,
        clienta_id: clientaId,
        nombre: f.nombre.trim(),
        servicio_id: f.servicio_id || null,
        sesiones_total: Number(f.sesiones_total),
        // Al editar no se manda: las lleva la base con cada sesión.
        ...(paquete ? {} : { sesiones_usadas: Number(f.sesiones_usadas) || 0 }),
        fecha_compra: f.fecha_compra,
        vencimiento: f.vencimiento || null,
        venta_id: f.venta_id || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['paquetes', clientaId] })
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
        etiqueta="Nombre del paquete"
        required
        placeholder="Ej.: 5 sesiones de carboxiterapia"
        value={f.nombre}
        onChange={set('nombre')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelect etiqueta="Servicio" value={f.servicio_id} onChange={set('servicio_id')}>
          <option value="">Varios / sin especificar</option>
          {servicios
            ?.filter((s) => s.activo || s.id === f.servicio_id)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.descripcion}
              </option>
            ))}
        </CampoSelect>
        <CampoTexto
          etiqueta="Número de sesiones"
          type="number"
          required
          min={Math.max(1, paquete?.sesiones_usadas ?? 1)}
          step="1"
          value={f.sesiones_total}
          onChange={set('sesiones_total')}
        />
        <CampoTexto
          etiqueta="Fecha de compra"
          type="date"
          required
          value={f.fecha_compra}
          onChange={set('fecha_compra')}
        />
        <CampoTexto
          etiqueta="Vencimiento (opcional)"
          type="date"
          min={f.fecha_compra}
          value={f.vencimiento}
          onChange={set('vencimiento')}
        />
        {!paquete && (
          <CampoTexto
            etiqueta="Sesiones ya usadas"
            type="number"
            min="0"
            max={f.sesiones_total || undefined}
            step="1"
            value={f.sesiones_usadas}
            onChange={set('sesiones_usadas')}
            ayuda="Solo si el paquete empezó antes de usar el sistema."
          />
        )}
        <CampoSelect etiqueta="Venta (opcional)" value={f.venta_id} onChange={set('venta_id')}>
          <option value="">Sin enlazar</option>
          {ventas
            ?.filter((v) => !v.anulada_at || v.id === f.venta_id)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {numeroComprobante(v.serie, v.numero)} · {fecha(v.fecha)} · {money(v.total)}
              </option>
            ))}
        </CampoSelect>
      </div>
      <div className="flex justify-end gap-2 border-t border-gris pt-4">
        <Boton variante="secundario" type="button" onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" cargando={guardar.isPending}>
          Guardar
        </Boton>
      </div>
    </form>
  )
}

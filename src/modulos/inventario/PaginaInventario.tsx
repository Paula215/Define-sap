import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoSelect, CampoTexto } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { fecha, fechaHora } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import {
  archivarInsumo,
  estaBajo,
  guardarInsumo,
  listarInsumos,
  listarMovimientos,
  registrarMovimiento,
  type Insumo,
  type TipoMovimiento,
} from './api'

const TIPOS: Record<TipoMovimiento, string> = {
  entrada: 'Entrada',
  salida: 'Salida',
  ajuste: 'Ajuste',
}

export function PaginaInventario() {
  const qc = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [verArchivados, setVerArchivados] = useState(false)
  const [editando, setEditando] = useState<Insumo | 'nuevo' | null>(null)
  const [moviendo, setMoviendo] = useState<Insumo | null>(null)
  const [historial, setHistorial] = useState<Insumo | null>(null)

  const { data: insumos, isPending, error } = useQuery({
    queryKey: ['insumos'],
    queryFn: listarInsumos,
  })

  const archivar = useMutation({
    mutationFn: (i: Insumo) => archivarInsumo(i.id, !i.activo),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['insumos'] }),
  })

  const texto = busqueda.trim().toLowerCase()
  const visibles = (insumos ?? []).filter(
    (i) =>
      i.activo !== verArchivados &&
      `${i.nombre} ${i.categoria ?? ''}`.toLowerCase().includes(texto),
  )
  const bajos = (insumos ?? []).filter(estaBajo)
  const hayArchivados = (insumos ?? []).some((i) => !i.activo)

  return (
    <>
      <Encabezado
        titulo="Inventario"
        descripcion="Insumos del estudio y sus movimientos"
        acciones={<Boton onClick={() => setEditando('nuevo')}>Nuevo insumo</Boton>}
      />

      {(error || archivar.error) && (
        <Aviso tono="error" className="mb-4">
          {mensajeError(error ?? archivar.error)}
        </Aviso>
      )}

      {bajos.length > 0 && (
        <Aviso tono="alerta" titulo={`Por reponer (${bajos.length})`} className="mb-4">
          {bajos.map((i) => `${i.nombre}: ${Number(i.stock)} ${i.unidad}`).join(' · ')}
        </Aviso>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
          <CampoTexto
            placeholder="Buscar insumo o categoría…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        {(hayArchivados || verArchivados) && (
          <Boton variante="texto" onClick={() => setVerArchivados(!verArchivados)}>
            {verArchivados ? 'Ver activos' : 'Ver archivados'}
          </Boton>
        )}
      </div>

      {isPending ? (
        <Cargando />
      ) : visibles.length === 0 ? (
        <EstadoVacio
          titulo={texto || verArchivados ? 'Sin resultados' : 'Todavía no hay insumos'}
          descripcion={
            texto || verArchivados
              ? 'Ningún insumo coincide.'
              : 'Registra los insumos que usas para saber cuándo reponerlos.'
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((i) => (
            <li
              key={i.id}
              className={`rounded-xl border bg-white p-4 ${estaBajo(i) ? 'border-amber-400' : 'border-gris'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-morado">{i.nombre}</p>
                  {i.categoria && <p className="text-xs text-plomo/60">{i.categoria}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p
                    className={`text-xl font-semibold ${estaBajo(i) ? 'text-amber-700' : 'text-morado'}`}
                  >
                    {Number(i.stock)}{' '}
                    <span className="text-xs font-normal text-plomo/60">{i.unidad}</span>
                  </p>
                  <p className="text-xs text-plomo/50">Mínimo {Number(i.stock_minimo)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1 border-t border-gris pt-2">
                {i.activo && (
                  <Boton variante="secundario" onClick={() => setMoviendo(i)}>
                    Movimiento
                  </Boton>
                )}
                <Boton variante="texto" onClick={() => setHistorial(i)}>
                  Historial
                </Boton>
                <Boton variante="texto" onClick={() => setEditando(i)}>
                  Editar
                </Boton>
                <Boton
                  variante="texto"
                  disabled={archivar.isPending}
                  onClick={() => archivar.mutate(i)}
                >
                  {i.activo ? 'Archivar' : 'Reactivar'}
                </Boton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        abierto={editando !== null}
        titulo={editando === 'nuevo' ? 'Nuevo insumo' : 'Editar insumo'}
        onCerrar={() => setEditando(null)}
      >
        {editando && (
          <FormInsumo
            insumo={editando === 'nuevo' ? undefined : editando}
            onCerrar={() => setEditando(null)}
          />
        )}
      </Modal>

      <Modal
        abierto={moviendo !== null}
        titulo={moviendo?.nombre ?? ''}
        onCerrar={() => setMoviendo(null)}
        ancho="max-w-lg"
      >
        {moviendo && <FormMovimiento insumo={moviendo} onCerrar={() => setMoviendo(null)} />}
      </Modal>

      <Modal
        abierto={historial !== null}
        titulo={`Historial — ${historial?.nombre ?? ''}`}
        onCerrar={() => setHistorial(null)}
      >
        {historial && <Historial insumo={historial} />}
      </Modal>
    </>
  )
}

function FormInsumo({ insumo, onCerrar }: { insumo?: Insumo; onCerrar: () => void }) {
  const qc = useQueryClient()
  // Si el insumo se creó pero falló su stock inicial, reintentar no lo duplica.
  const [idCreado, setIdCreado] = useState<string>()
  const [f, setF] = useState({
    nombre: insumo?.nombre ?? '',
    categoria: insumo?.categoria ?? '',
    unidad: insumo?.unidad ?? 'unidad',
    stock_minimo: String(insumo?.stock_minimo ?? ''),
    inicial: '',
  })
  const set = (campo: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [campo]: e.target.value })

  const guardar = useMutation({
    mutationFn: async () => {
      const guardado = await guardarInsumo({
        id: insumo?.id ?? idCreado,
        nombre: f.nombre.trim(),
        categoria: f.categoria.trim() || null,
        unidad: f.unidad.trim(),
        stock_minimo: Number(f.stock_minimo) || 0,
      })
      setIdCreado(guardado.id)
      if (!insumo && Number(f.inicial) > 0) {
        await registrarMovimiento({
          insumo_id: guardado.id,
          tipo: 'entrada',
          cantidad: Number(f.inicial),
          motivo: 'Stock inicial',
          lote: '',
          vencimiento: '',
        })
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['insumos'] }),
    onSuccess: onCerrar,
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
      <CampoTexto etiqueta="Nombre" required value={f.nombre} onChange={set('nombre')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto etiqueta="Categoría" value={f.categoria} onChange={set('categoria')} />
        <CampoTexto
          etiqueta="Unidad"
          required
          value={f.unidad}
          onChange={set('unidad')}
          ayuda="Unidad, caja, ml, frasco…"
        />
        <CampoTexto
          etiqueta="Stock mínimo"
          type="number"
          min="0"
          step="0.01"
          value={f.stock_minimo}
          onChange={set('stock_minimo')}
          ayuda="Avisa cuando el stock llega a esta cantidad."
        />
        {!insumo && (
          <CampoTexto
            etiqueta="Stock inicial"
            type="number"
            min="0"
            step="0.01"
            value={f.inicial}
            onChange={set('inicial')}
          />
        )}
      </div>
      <Acciones cargando={guardar.isPending} onCancelar={onCerrar} />
    </form>
  )
}

function FormMovimiento({ insumo, onCerrar }: { insumo: Insumo; onCerrar: () => void }) {
  const qc = useQueryClient()
  const [f, setF] = useState({
    tipo: 'entrada' as TipoMovimiento,
    cantidad: '',
    motivo: '',
    lote: '',
    vencimiento: '',
  })

  const guardar = useMutation({
    mutationFn: () =>
      registrarMovimiento({ ...f, insumo_id: insumo.id, cantidad: Number(f.cantidad) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['insumos'] })
      qc.invalidateQueries({ queryKey: ['movimientos', insumo.id] })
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
      <p className="text-sm">
        Stock actual:{' '}
        <strong>
          {Number(insumo.stock)} {insumo.unidad}
        </strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSelect
          etiqueta="Tipo"
          value={f.tipo}
          onChange={(e) => setF({ ...f, tipo: e.target.value as TipoMovimiento })}
        >
          <option value="entrada">Entrada (compra)</option>
          <option value="salida">Salida (uso)</option>
          <option value="ajuste">Ajuste (conteo)</option>
        </CampoSelect>
        <CampoTexto
          etiqueta={f.tipo === 'ajuste' ? 'Cantidad contada' : 'Cantidad'}
          type="number"
          required
          min={f.tipo === 'ajuste' ? '0' : '0.01'}
          step="0.01"
          value={f.cantidad}
          onChange={(e) => setF({ ...f, cantidad: e.target.value })}
          ayuda={f.tipo === 'ajuste' ? 'Lo que hay de verdad: el stock quedará así.' : undefined}
        />
        {f.tipo === 'entrada' && (
          <>
            <CampoTexto
              etiqueta="Lote"
              value={f.lote}
              onChange={(e) => setF({ ...f, lote: e.target.value })}
            />
            <CampoTexto
              etiqueta="Vencimiento"
              type="date"
              value={f.vencimiento}
              onChange={(e) => setF({ ...f, vencimiento: e.target.value })}
            />
          </>
        )}
      </div>
      <CampoTexto
        etiqueta="Motivo"
        required={f.tipo === 'ajuste'}
        value={f.motivo}
        onChange={(e) => setF({ ...f, motivo: e.target.value })}
      />
      <Acciones cargando={guardar.isPending} onCancelar={onCerrar} />
    </form>
  )
}

function Historial({ insumo }: { insumo: Insumo }) {
  const { data, isPending, error } = useQuery({
    queryKey: ['movimientos', insumo.id],
    queryFn: () => listarMovimientos(insumo.id),
  })
  if (isPending) return <Cargando />
  if (error) return <Aviso tono="error">{mensajeError(error)}</Aviso>
  if (data.length === 0) return <p className="text-sm text-plomo/60">Sin movimientos todavía.</p>

  return (
    <ul className="divide-y divide-gris text-sm">
      {data.map((m) => {
        const cambio = Number(m.cantidad) * (m.tipo === 'salida' ? -1 : 1)
        return (
          <li key={m.id} className="flex justify-between gap-3 py-2.5">
            <div>
              <p className="font-medium">{TIPOS[m.tipo as TipoMovimiento]}</p>
              <p className="text-xs text-plomo/60">
                {[
                  fechaHora(m.fecha),
                  m.motivo,
                  m.lote && `Lote ${m.lote}`,
                  m.vencimiento && `Vence ${fecha(m.vencimiento)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className={`font-semibold ${cambio < 0 ? 'text-red-700' : 'text-green-700'}`}>
                {cambio > 0 ? '+' : ''}
                {cambio}
              </p>
              {m.stock_resultante !== null && (
                <p className="text-xs text-plomo/50">Quedó en {Number(m.stock_resultante)}</p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function Acciones({ cargando, onCancelar }: { cargando: boolean; onCancelar: () => void }) {
  return (
    <div className="flex justify-end gap-2 border-t border-gris pt-4">
      <Boton variante="secundario" type="button" onClick={onCancelar}>
        Cancelar
      </Boton>
      <Boton type="submit" cargando={cargando}>
        Guardar
      </Boton>
    </div>
  )
}

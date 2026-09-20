import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoTexto, CampoSelect } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { money } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { listarServicios, guardarServicio, cambiarEstadoServicio, categoriasDe, type Servicio } from './api'

type Borrador = {
  id?: string
  codigo: string
  descripcion: string
  tipo: string
  precio: string
  activo: boolean
}

const VACIO: Borrador = { codigo: '', descripcion: '', tipo: '', precio: '', activo: true }

export function PaginaServicios() {
  const qc = useQueryClient()
  const [busqueda, setBusqueda] = useState('')
  const [categoria, setCategoria] = useState('')
  const [borrador, setBorrador] = useState<Borrador | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { data: servicios, isPending } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })

  const guardar = useMutation({
    mutationFn: (b: Borrador) =>
      guardarServicio({
        id: b.id,
        codigo: b.codigo.trim(),
        descripcion: b.descripcion.trim(),
        tipo: b.tipo.trim().toUpperCase(),
        precio: Number(b.precio),
        activo: b.activo,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['servicios'] })
      setBorrador(null)
      setError(null)
    },
    onError: (e) => setError(mensajeError(e)),
  })

  const alternar = useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) => cambiarEstadoServicio(id, activo),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['servicios'] }),
    onError: (e) => setError(mensajeError(e)),
  })

  const categorias = useMemo(() => (servicios ? categoriasDe(servicios) : []), [servicios])

  const visibles = useMemo(() => {
    if (!servicios) return []
    const texto = busqueda.trim().toLowerCase()
    return servicios.filter(
      (s) =>
        (!categoria || s.tipo === categoria) &&
        (!texto ||
          s.descripcion.toLowerCase().includes(texto) ||
          s.codigo.toLowerCase().includes(texto)),
    )
  }, [servicios, busqueda, categoria])

  return (
    <>
      <Encabezado
        titulo="Servicios"
        descripcion="Catálogo y precios del estudio"
        acciones={<Boton onClick={() => setBorrador({ ...VACIO })}>Nuevo servicio</Boton>}
      />

      {error && (
        <Aviso tono="error" className="mb-4">
          {error}
        </Aviso>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <CampoTexto
            placeholder="Buscar por nombre o código…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <div className="sm:w-64">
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
      ) : visibles.length === 0 ? (
        <EstadoVacio titulo="Sin resultados" descripcion="Prueba con otro nombre o categoría." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gris bg-white">
          <table className="w-full text-sm">
            <thead className="bg-lila-suave text-left text-xs tracking-wide text-morado uppercase">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Servicio</th>
                <th className="hidden px-4 py-3 sm:table-cell">Categoría</th>
                <th className="px-4 py-3 text-right">Precio</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gris">
              {visibles.map((s: Servicio) => (
                <tr key={s.id} className={s.activo ? '' : 'bg-hueso/60 text-plomo/50'}>
                  <td className="px-4 py-3 font-mono text-xs">{s.codigo}</td>
                  <td className="px-4 py-3">
                    {s.descripcion}
                    {!s.activo && <span className="ml-2 text-xs">(inactivo)</span>}
                    <span className="block text-xs text-plomo/50 sm:hidden">{s.tipo}</span>
                  </td>
                  <td className="hidden px-4 py-3 text-xs sm:table-cell">{s.tipo}</td>
                  <td className="px-4 py-3 text-right font-medium">{money(s.precio)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Boton
                        variante="texto"
                        onClick={() =>
                          setBorrador({
                            id: s.id,
                            codigo: s.codigo,
                            descripcion: s.descripcion,
                            tipo: s.tipo,
                            precio: String(s.precio),
                            activo: s.activo,
                          })
                        }
                      >
                        Editar
                      </Boton>
                      <Boton
                        variante="texto"
                        onClick={() => alternar.mutate({ id: s.id, activo: !s.activo })}
                      >
                        {s.activo ? 'Desactivar' : 'Activar'}
                      </Boton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        abierto={borrador !== null}
        titulo={borrador?.id ? 'Editar servicio' : 'Nuevo servicio'}
        onCerrar={() => setBorrador(null)}
        ancho="max-w-lg"
      >
        {borrador && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              guardar.mutate(borrador)
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Código"
                required
                value={borrador.codigo}
                onChange={(e) => setBorrador({ ...borrador, codigo: e.target.value })}
                ayuda="Ej. 07001"
              />
              <CampoTexto
                etiqueta="Precio (S/)"
                type="number"
                step="0.01"
                min="0"
                required
                value={borrador.precio}
                onChange={(e) => setBorrador({ ...borrador, precio: e.target.value })}
              />
            </div>

            <CampoTexto
              etiqueta="Descripción"
              required
              value={borrador.descripcion}
              onChange={(e) => setBorrador({ ...borrador, descripcion: e.target.value })}
            />

            <CampoTexto
              etiqueta="Categoría"
              required
              list="categorias-servicio"
              value={borrador.tipo}
              onChange={(e) => setBorrador({ ...borrador, tipo: e.target.value })}
              ayuda="Se agrupa por esta categoría en el punto de venta y en reportes."
            />
            <datalist id="categorias-servicio">
              {categorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#511f52]"
                checked={borrador.activo}
                onChange={(e) => setBorrador({ ...borrador, activo: e.target.checked })}
              />
              Activo (disponible en el punto de venta)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Boton variante="secundario" type="button" onClick={() => setBorrador(null)}>
                Cancelar
              </Boton>
              <Boton type="submit" cargando={guardar.isPending}>
                Guardar
              </Boton>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}

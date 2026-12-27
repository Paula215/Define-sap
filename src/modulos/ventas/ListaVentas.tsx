import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoTexto, CampoSelect } from '@/componentes/Campos'
import { Cargando } from '@/componentes/Cargando'
import { Aviso } from '@/componentes/Aviso'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { BadgeEstadoVenta } from '@/componentes/Badge'
import { fechaHora, money, numeroComprobante } from '@/lib/formato'
import { listarVentas, METODOS_PAGO, TOPE_VENTAS, type FiltrosVentas } from './api'

export function ListaVentas() {
  const [filtros, setFiltros] = useState<FiltrosVentas>({})

  const { data: ventas, isPending } = useQuery({
    queryKey: ['ventas', filtros],
    queryFn: () => listarVentas(filtros),
  })

  return (
    <>
      <Encabezado
        titulo="Comprobantes"
        descripcion="Todas las ventas registradas"
        acciones={
          <Link to="/ventas/nueva">
            <Boton>Nueva venta</Boton>
          </Link>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CampoTexto
          etiqueta="Desde"
          type="date"
          value={filtros.desde ?? ''}
          onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })}
        />
        <CampoTexto
          etiqueta="Hasta"
          type="date"
          value={filtros.hasta ?? ''}
          onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })}
        />
        <CampoSelect
          etiqueta="Tipo"
          value={filtros.tipo_comprobante ?? ''}
          onChange={(e) =>
            setFiltros({ ...filtros, tipo_comprobante: e.target.value as FiltrosVentas['tipo_comprobante'] })
          }
        >
          <option value="">Todos</option>
          <option value="electronica">Electrónicas</option>
          <option value="interna">Internas</option>
        </CampoSelect>
        <CampoSelect
          etiqueta="Método de pago"
          value={filtros.metodo_pago ?? ''}
          onChange={(e) => setFiltros({ ...filtros, metodo_pago: e.target.value })}
        >
          <option value="">Todos</option>
          {METODOS_PAGO.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </CampoSelect>
      </div>

      {ventas && ventas.length >= TOPE_VENTAS && (
        <Aviso tono="alerta" className="mb-4">
          Se muestran los {TOPE_VENTAS} comprobantes más recientes. Usa las fechas para ver los
          anteriores.
        </Aviso>
      )}

      {isPending ? (
        <Cargando />
      ) : !ventas || ventas.length === 0 ? (
        <EstadoVacio
          titulo="Sin comprobantes"
          descripcion="No hay ventas que coincidan con los filtros."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gris bg-white">
          <table className="w-full text-sm">
            <thead className="bg-lila-suave text-left text-xs tracking-wide text-morado uppercase">
              <tr>
                <th className="px-4 py-3">Comprobante</th>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Clienta</th>
                <th className="hidden px-4 py-3 sm:table-cell">Pago</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gris">
              {ventas.map((v) => (
                <tr key={v.id} className="hover:bg-lila-suave/50">
                  <td className="px-4 py-3">
                    <Link
                      to={`/ventas/${v.id}`}
                      className="font-mono text-xs text-morado hover:underline"
                    >
                      {numeroComprobante(v.serie, v.numero)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs">{fechaHora(v.fecha)}</td>
                  <td className="px-4 py-3">{v.clienta_nombre}</td>
                  <td className="hidden px-4 py-3 text-xs sm:table-cell">{v.metodo_pago}</td>
                  <td
                    className={`px-4 py-3 text-right font-medium ${v.anulada_at ? 'text-plomo/40 line-through' : ''}`}
                  >
                    {money(v.total)}
                    {Number(v.saldo) > 0 && (
                      <span className="block text-xs font-normal text-amber-700">
                        Saldo {money(v.saldo)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <BadgeEstadoVenta estado_sunat={v.estado_sunat} anulada_at={v.anulada_at} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

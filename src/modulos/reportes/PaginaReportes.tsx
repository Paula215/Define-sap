import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Encabezado } from '@/componentes/Layout'
import { CampoTexto, CampoSelect } from '@/componentes/Campos'
import { Cargando } from '@/componentes/Cargando'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { BadgeSunat } from '@/componentes/Badge'
import { fecha, money, numeroComprobante } from '@/lib/formato'
import { listarServicios } from '@/modulos/servicios/api'
import {
  listarTodasLasVentas,
  METODOS_PAGO,
  type FiltrosVentas,
  type VentaConItems,
} from '@/modulos/ventas/api'

/** Primer día del mes en curso, en formato aaaa-mm-dd. */
function inicioDeMes(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function hoy(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function PaginaReportes() {
  const [filtros, setFiltros] = useState<FiltrosVentas>({
    desde: inicioDeMes(),
    hasta: hoy(),
    tipo_comprobante: '',
  })

  const { data: ventas, isPending } = useQuery({
    queryKey: ['reportes', filtros],
    queryFn: () => listarTodasLasVentas({ ...filtros, sin_anuladas: true }),
  })

  const { data: servicios } = useQuery({
    queryKey: ['servicios'],
    queryFn: () => listarServicios(),
  })

  const resumen = useMemo(() => calcularResumen(ventas ?? [], servicios ?? []), [ventas, servicios])

  return (
    <>
      <Encabezado titulo="Reportes" descripcion="Ingresos del periodo y desglose por servicio" />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
          etiqueta="Tipo de comprobante"
          value={filtros.tipo_comprobante ?? ''}
          onChange={(e) =>
            setFiltros({
              ...filtros,
              tipo_comprobante: e.target.value as FiltrosVentas['tipo_comprobante'],
            })
          }
        >
          <option value="">Todos</option>
          <option value="electronica">Solo electrónicas</option>
          <option value="interna">Solo internas</option>
        </CampoSelect>
        <CampoSelect
          etiqueta="Servicio"
          value={filtros.servicio_id ?? ''}
          onChange={(e) => setFiltros({ ...filtros, servicio_id: e.target.value })}
        >
          <option value="">Todos</option>
          {(servicios ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.descripcion}
            </option>
          ))}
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

      {isPending ? (
        <Cargando />
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Tarjeta titulo="Ingresos del periodo" valor={money(resumen.total)} destacada />
            <Tarjeta
              titulo="Facturado a SUNAT"
              valor={money(resumen.totalElectronica)}
              detalle={`${resumen.nElectronica} boleta(s) electrónica(s)`}
            />
            <Tarjeta
              titulo="Ventas internas"
              valor={money(resumen.totalInterna)}
              detalle={`${resumen.nInterna} comprobante(s) interno(s)`}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-gris bg-white p-4">
              <h2 className="mb-4 font-display text-lg text-morado">Ingresos por categoría</h2>
              {resumen.porCategoria.length === 0 ? (
                <p className="py-8 text-center text-sm text-plomo/60">Sin datos en el periodo.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={resumen.porCategoria} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid horizontal={false} stroke="#e5e5e5" />
                      <XAxis type="number" tickFormatter={(v) => `S/ ${v}`} fontSize={11} />
                      <YAxis type="category" dataKey="categoria" width={120} fontSize={11} />
                      <Tooltip
                        formatter={(v) => money(Number(v ?? 0))}
                        contentStyle={{ fontSize: 12, borderRadius: 8 }}
                      />
                      <Bar dataKey="monto" radius={[0, 4, 4, 0]}>
                        {resumen.porCategoria.map((_, i) => (
                          <Cell key={i} fill={i % 2 === 0 ? '#511f52' : '#7a3b7c'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-gris bg-white p-4">
              <h2 className="mb-3 font-display text-lg text-morado">Por método de pago</h2>
              {resumen.porMetodo.length === 0 ? (
                <p className="py-8 text-center text-sm text-plomo/60">Sin datos en el periodo.</p>
              ) : (
                <ul className="divide-y divide-gris text-sm">
                  {resumen.porMetodo.map((m) => (
                    <li key={m.metodo} className="flex items-center justify-between py-2.5">
                      <span>{m.metodo}</span>
                      <span className="font-medium">{money(m.monto)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="mt-5">
            <h2 className="mb-3 font-display text-lg text-morado">Detalle de comprobantes</h2>
            {!ventas || ventas.length === 0 ? (
              <EstadoVacio
                titulo="Sin comprobantes"
                descripcion="No hay ventas en el rango y filtros seleccionados."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-gris bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-lila-suave text-left text-xs tracking-wide text-morado uppercase">
                    <tr>
                      <th className="px-4 py-3">Comprobante</th>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Clienta</th>
                      <th className="hidden px-4 py-3 md:table-cell">Servicios</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gris">
                    {ventas.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-3">
                          <Link
                            to={`/ventas/${v.id}`}
                            className="font-mono text-xs text-morado hover:underline"
                          >
                            {numeroComprobante(v.serie, v.numero)}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-xs">{fecha(v.fecha)}</td>
                        <td className="px-4 py-3">{v.clienta_nombre}</td>
                        <td className="hidden px-4 py-3 text-xs text-plomo/70 md:table-cell">
                          {v.venta_items.map((i) => i.descripcion).join(', ')}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{money(v.total)}</td>
                        <td className="px-4 py-3">
                          <BadgeSunat estado={v.estado_sunat} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  )
}

function Tarjeta({
  titulo,
  valor,
  detalle,
  destacada = false,
}: {
  titulo: string
  valor: string
  detalle?: string
  destacada?: boolean
}) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        destacada ? 'border-morado bg-morado text-white' : 'border-gris bg-white'
      }`}
    >
      <p className={`text-xs ${destacada ? 'text-white/70' : 'text-plomo/60'}`}>{titulo}</p>
      <p className={`mt-1 text-2xl font-semibold ${destacada ? '' : 'text-morado'}`}>{valor}</p>
      {detalle && (
        <p className={`mt-0.5 text-xs ${destacada ? 'text-white/70' : 'text-plomo/50'}`}>{detalle}</p>
      )}
    </div>
  )
}

/**
 * Los totales se calculan sobre las ventas ya filtradas. Las ventas internas
 * suman al ingreso del periodo igual que las electrónicas; lo que cambia es que
 * se pueden aislar con el filtro de tipo de comprobante.
 */
function calcularResumen(
  ventas: VentaConItems[],
  servicios: { id: string; tipo: string }[],
) {
  const categoriaDe = new Map(servicios.map((s) => [s.id, s.tipo]))

  let total = 0
  let totalElectronica = 0
  let totalInterna = 0
  let nElectronica = 0
  let nInterna = 0

  const categorias = new Map<string, number>()
  const metodos = new Map<string, number>()

  for (const v of ventas) {
    const monto = Number(v.total)
    total += monto

    if (v.tipo_comprobante === 'electronica') {
      totalElectronica += monto
      nElectronica++
    } else {
      totalInterna += monto
      nInterna++
    }

    metodos.set(v.metodo_pago, (metodos.get(v.metodo_pago) ?? 0) + monto)

    // El descuento se aplica a nivel de venta, no de ítem. Se reparte entre los
    // ítems en proporción a su subtotal; si no, las categorías sumarían el
    // bruto y descuadrarían contra "Ingresos del periodo".
    const bruto = v.venta_items.reduce((s, i) => s + Number(i.subtotal), 0)
    const proporcion = bruto > 0 ? monto / bruto : 0

    for (const item of v.venta_items) {
      const cat = (item.servicio_id && categoriaDe.get(item.servicio_id)) || 'OTROS'
      categorias.set(cat, (categorias.get(cat) ?? 0) + Number(item.subtotal) * proporcion)
    }
  }

  return {
    total,
    totalElectronica,
    totalInterna,
    nElectronica,
    nInterna,
    porCategoria: [...categorias.entries()]
      .map(([categoria, monto]) => ({ categoria, monto: Number(monto.toFixed(2)) }))
      .sort((a, b) => b.monto - a.monto),
    porMetodo: [...metodos.entries()]
      .map(([metodo, monto]) => ({ metodo, monto }))
      .sort((a, b) => b.monto - a.monto),
  }
}

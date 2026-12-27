import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/contexto'
import { estaBajo, listarInsumos } from '@/modulos/inventario/api'

const MODULOS = [
  { a: '/ventas/nueva', icono: '🧾', texto: 'Nueva venta' },
  { a: '/citas', icono: '📅', texto: 'Citas' },
  { a: '/clientas', icono: '👩', texto: 'Clientas' },
  { a: '/ventas', icono: '📄', texto: 'Comprobantes' },
  { a: '/inventario', icono: '📦', texto: 'Inventario' },
  { a: '/servicios', icono: '💅', texto: 'Servicios' },
  { a: '/reportes', icono: '📊', texto: 'Reportes' },
  { a: '/configuracion', icono: '⚙️', texto: 'Configuración' },
]

/** Los primeros van fijos en la barra del celular; el resto, detrás de «Más». */
const FIJOS = 4

export function Layout() {
  const { perfil, cerrarSesion } = useAuth()
  const { pathname } = useLocation()
  const [masAbierto, setMasAbierto] = useState(false)

  const { data: insumos } = useQuery({ queryKey: ['insumos'], queryFn: listarInsumos })
  const porReponer = (insumos ?? []).filter(estaBajo).length
  const globo = (ruta: string) =>
    ruta === '/inventario' && porReponer > 0 ? (
      <span
        className="ml-auto rounded-full bg-red-600 px-1.5 text-xs leading-5 text-white"
        title={`${porReponer} insumo(s) por reponer`}
      >
        {porReponer}
      </span>
    ) : null

  const extras = MODULOS.slice(FIJOS)
  const enExtras = pathname !== '/ventas/nueva' && extras.some((m) => pathname.startsWith(m.a))

  return (
    <div className="min-h-screen bg-hueso">
      {/* Navegación lateral — escritorio */}
      <aside className="no-imprimir fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-gris bg-navbar lg:flex">
        <div className="px-6 py-6">
          <p className="font-display text-2xl leading-none text-morado">Define</p>
          <p className="mt-1 text-xs tracking-wide text-plomo/60 uppercase">Belleza Integral</p>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {MODULOS.map((m) => (
            <NavLink
              key={m.a}
              to={m.a}
              end={m.a === '/ventas'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-morado text-white' : 'text-plomo hover:bg-lila'
                }`
              }
            >
              <span aria-hidden>{m.icono}</span>
              {m.texto}
              {globo(m.a)}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gris/70 px-4 py-4">
          <p className="truncate text-sm font-medium text-plomo">{perfil?.nombre ?? '—'}</p>
          <button
            type="button"
            onClick={cerrarSesion}
            className="mt-1 text-xs text-morado hover:underline"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Cabecera — celular */}
      <header className="no-imprimir sticky top-0 z-30 flex items-center justify-between border-b border-gris bg-navbar px-4 py-3 lg:hidden">
        <p className="font-display text-xl text-morado">Define</p>
        <button type="button" onClick={cerrarSesion} className="text-xs text-morado">
          Cerrar sesión
        </button>
      </header>

      <main className="px-4 pt-4 pb-24 lg:ml-60 lg:px-8 lg:py-8">
        <Outlet />
      </main>

      {/* Módulos que no entran en la barra — celular */}
      {masAbierto && (
        <div
          className="no-imprimir fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setMasAbierto(false)}
        >
          <nav className="absolute inset-x-0 bottom-0 space-y-1 rounded-t-2xl bg-white px-4 pt-4 pb-24">
            {extras.map((m) => (
              <NavLink
                key={m.a}
                to={m.a}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-3 font-medium ${
                    isActive ? 'bg-lila text-morado' : 'text-plomo'
                  }`
                }
              >
                <span aria-hidden>{m.icono}</span>
                {m.texto}
                {globo(m.a)}
              </NavLink>
            ))}
          </nav>
        </div>
      )}

      {/* Navegación inferior — celular */}
      <nav className="no-imprimir fixed inset-x-0 bottom-0 z-30 flex border-t border-gris bg-white lg:hidden">
        {MODULOS.slice(0, FIJOS).map((m) => (
          <NavLink
            key={m.a}
            to={m.a}
            end={m.a === '/ventas'}
            onClick={() => setMasAbierto(false)}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
                isActive ? 'text-morado' : 'text-plomo/60'
              }`
            }
          >
            <span className="text-lg" aria-hidden>
              {m.icono}
            </span>
            {m.texto}
          </NavLink>
        ))}
        <button
          type="button"
          aria-expanded={masAbierto}
          onClick={() => setMasAbierto(!masAbierto)}
          className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
            masAbierto || enExtras ? 'text-morado' : 'text-plomo/60'
          }`}
        >
          <span className="text-lg" aria-hidden>
            ☰
          </span>
          Más
          {porReponer > 0 && (
            <span className="absolute top-2 right-1/3 h-2 w-2 rounded-full bg-red-600" />
          )}
        </button>
      </nav>
    </div>
  )
}

/** Encabezado estándar de cada módulo. */
export function Encabezado({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string
  descripcion?: string
  acciones?: React.ReactNode
}) {
  return (
    <div className="no-imprimir mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl text-morado lg:text-3xl">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-plomo/70">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  )
}

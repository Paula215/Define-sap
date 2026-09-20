import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '@/auth/contexto'

const MODULOS = [
  { a: '/ventas/nueva', icono: '🧾', texto: 'Nueva venta' },
  { a: '/ventas', icono: '📄', texto: 'Comprobantes' },
  { a: '/clientas', icono: '👩', texto: 'Clientas' },
  { a: '/servicios', icono: '💅', texto: 'Servicios' },
  { a: '/reportes', icono: '📊', texto: 'Reportes' },
  { a: '/configuracion', icono: '⚙️', texto: 'Configuración' },
]

export function Layout() {
  const { perfil, cerrarSesion } = useAuth()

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

      {/* Navegación inferior — celular */}
      <nav className="no-imprimir fixed inset-x-0 bottom-0 z-30 flex border-t border-gris bg-white lg:hidden">
        {MODULOS.slice(0, 5).map((m) => (
          <NavLink
            key={m.a}
            to={m.a}
            end={m.a === '/ventas'}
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

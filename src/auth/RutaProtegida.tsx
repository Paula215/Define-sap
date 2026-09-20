import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './contexto'
import { Cargando } from '@/componentes/Cargando'

/** Cualquier ruta del sistema exige una sesión activa. */
export function RutaProtegida() {
  const { session, cargando } = useAuth()
  const location = useLocation()

  if (cargando) return <Cargando pantallaCompleta />
  if (!session) return <Navigate to="/ingresar" replace state={{ desde: location.pathname }} />

  return <Outlet />
}

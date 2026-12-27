import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { RutaProtegida } from '@/auth/RutaProtegida'
import { PaginaIngreso } from '@/auth/PaginaIngreso'
import { Layout } from '@/componentes/Layout'
import { PuntoDeVenta } from '@/modulos/ventas/PuntoDeVenta'
import { ListaVentas } from '@/modulos/ventas/ListaVentas'
import { PaginaComprobante } from '@/modulos/ventas/PaginaComprobante'
import { PaginaClientas } from '@/modulos/clientas/PaginaClientas'
import { FichaClienta } from '@/modulos/clientas/FichaClienta'
import { PaginaConsentimiento } from '@/modulos/consentimientos/PaginaConsentimiento'
import { PaginaCitas } from '@/modulos/citas/PaginaCitas'
import { PaginaInventario } from '@/modulos/inventario/PaginaInventario'
import { PaginaServicios } from '@/modulos/servicios/PaginaServicios'
import { PaginaConfiguracion } from '@/modulos/configuracion/PaginaConfiguracion'
import { Cargando } from '@/componentes/Cargando'

// Los reportes cargan la librería de gráficos: se traen solo al abrir el módulo.
const PaginaReportes = lazy(() =>
  import('@/modulos/reportes/PaginaReportes').then((m) => ({ default: m.PaginaReportes })),
)

export const router = createBrowserRouter([
  { path: '/ingresar', element: <PaginaIngreso /> },
  {
    element: <RutaProtegida />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <Navigate to="/ventas/nueva" replace /> },
          { path: 'ventas', element: <ListaVentas /> },
          { path: 'ventas/nueva', element: <PuntoDeVenta /> },
          { path: 'ventas/:id', element: <PaginaComprobante /> },
          { path: 'clientas', element: <PaginaClientas /> },
          { path: 'clientas/:id', element: <FichaClienta /> },
          { path: 'consentimientos/:id', element: <PaginaConsentimiento /> },
          { path: 'citas', element: <PaginaCitas /> },
          { path: 'inventario', element: <PaginaInventario /> },
          { path: 'servicios', element: <PaginaServicios /> },
          {
            path: 'reportes',
            element: (
              <Suspense fallback={<Cargando />}>
                <PaginaReportes />
              </Suspense>
            ),
          },
          { path: 'configuracion', element: <PaginaConfiguracion /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

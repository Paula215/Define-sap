import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Encabezado } from '@/componentes/Layout'
import { Boton } from '@/componentes/Boton'
import { CampoTexto } from '@/componentes/Campos'
import { Modal } from '@/componentes/Modal'
import { Cargando } from '@/componentes/Cargando'
import { EstadoVacio } from '@/componentes/EstadoVacio'
import { Aviso } from '@/componentes/Aviso'
import { edad, fecha, nombreCompleto } from '@/lib/formato'
import { listarClientas, tieneAlertaMedica, TOPE_CLIENTAS } from './api'
import { FormClienta } from './FormClienta'

export function PaginaClientas() {
  const [busqueda, setBusqueda] = useState('')
  const [nueva, setNueva] = useState(false)

  const { data: clientas, isPending } = useQuery({
    queryKey: ['clientas', busqueda],
    queryFn: () => listarClientas(busqueda),
  })

  return (
    <>
      <Encabezado
        titulo="Clientas"
        descripcion="Fichas, datos de contacto e historial"
        acciones={<Boton onClick={() => setNueva(true)}>Nueva clienta</Boton>}
      />

      <div className="mb-4">
        <CampoTexto
          placeholder="Buscar por nombre, apellido, teléfono o DNI…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {clientas && clientas.length >= TOPE_CLIENTAS && (
        <Aviso tono="alerta" className="mb-4">
          Se muestran las primeras {TOPE_CLIENTAS} fichas. Usa el buscador para llegar al resto.
        </Aviso>
      )}

      {isPending ? (
        <Cargando />
      ) : !clientas || clientas.length === 0 ? (
        <EstadoVacio
          titulo={busqueda ? 'Sin resultados' : 'Todavía no hay clientas registradas'}
          descripcion={
            busqueda ? 'Prueba con otro nombre o teléfono.' : 'Crea la primera ficha para empezar.'
          }
          accion={!busqueda && <Boton onClick={() => setNueva(true)}>Nueva clienta</Boton>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {clientas.map((c) => {
            const años = edad(c.fecha_nacimiento)
            return (
              <Link
                key={c.id}
                to={`/clientas/${c.id}`}
                className="rounded-xl border border-gris bg-white p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-morado">{nombreCompleto(c)}</p>
                  {tieneAlertaMedica(c) && (
                    <span
                      className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"
                      title="Tiene información de salud registrada"
                    >
                      ⚠ Salud
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-plomo/70">
                  {c.telefono ?? 'Sin teléfono'}
                  {años !== null && ` · ${años} años`}
                </p>
                <p className="mt-0.5 text-xs text-plomo/50">
                  {c.distrito ? `${c.distrito} · ` : ''}Desde {fecha(c.fecha_registro)}
                </p>
              </Link>
            )
          })}
        </div>
      )}

      <Modal abierto={nueva} titulo="Nueva clienta" onCerrar={() => setNueva(false)}>
        <FormClienta onGuardado={() => setNueva(false)} onCancelar={() => setNueva(false)} />
      </Modal>
    </>
  )
}

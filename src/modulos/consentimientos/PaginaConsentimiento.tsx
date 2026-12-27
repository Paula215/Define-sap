import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { Boton } from '@/componentes/Boton'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'
import { fechaHora } from '@/lib/formato'
import { mensajeError } from '@/lib/errores'
import { obtenerConsentimiento } from './api'

/** Consentimiento firmado, listo para imprimir. */
export function PaginaConsentimiento() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data: c, isPending, error } = useQuery({
    queryKey: ['consentimiento', id],
    queryFn: () => obtenerConsentimiento(id),
  })

  if (isPending) return <Cargando />
  if (error) return <Aviso tono="error">{mensajeError(error)}</Aviso>

  return (
    <>
      <div className="no-imprimir mb-5 flex justify-between gap-2">
        <Boton variante="secundario" onClick={() => navigate(`/clientas/${c.clienta_id}`)}>
          Volver a la ficha
        </Boton>
        <Boton onClick={() => window.print()}>Imprimir</Boton>
      </div>
      <article className="mx-auto max-w-2xl rounded-xl border border-gris bg-white p-8 print:border-0 print:p-0">
        <header className="mb-6 text-center">
          <p className="font-display text-2xl text-morado">Define</p>
          <h1 className="mt-2 text-lg">Consentimiento informado</h1>
        </header>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{c.texto}</p>
        <footer className="mt-10 w-72 break-inside-avoid text-sm">
          <img src={c.firma_url} alt={`Firma de ${c.clienta_nombre}`} className="w-full" />
          <p className="border-t border-plomo pt-1 font-medium">{c.clienta_nombre}</p>
          {c.clienta_dni && <p>DNI {c.clienta_dni}</p>}
          <p className="text-xs text-plomo/60">Firmado el {fechaHora(c.fecha)}</p>
        </footer>
      </article>
    </>
  )
}

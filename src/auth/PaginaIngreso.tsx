import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { mensajeError } from '@/lib/errores'
import { useAuth } from './contexto'
import { Boton } from '@/componentes/Boton'
import { CampoTexto } from '@/componentes/Campos'
import { Aviso } from '@/componentes/Aviso'
import { Cargando } from '@/componentes/Cargando'

export function PaginaIngreso() {
  const { session, cargando } = useAuth()
  const location = useLocation()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (cargando) return <Cargando pantallaCompleta />
  if (session) {
    const destino = (location.state as { desde?: string } | null)?.desde ?? '/ventas/nueva'
    return <Navigate to={destino} replace />
  }

  const ingresar = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    const { error: err } = await supabase.auth.signInWithPassword({
      email: correo.trim(),
      password: clave,
    })
    if (err) setError(mensajeError(err.message))
    setEnviando(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-lila-suave px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-4xl text-morado">Define</p>
          <p className="mt-1 text-sm tracking-widest text-plomo/60 uppercase">Belleza Integral</p>
        </div>

        <form
          onSubmit={ingresar}
          className="space-y-4 rounded-2xl border border-gris bg-white px-6 py-7 shadow-sm"
        >
          <h1 className="font-display text-xl text-morado">Ingresar al sistema</h1>

          {error && <Aviso tono="error">{error}</Aviso>}

          <CampoTexto
            etiqueta="Correo"
            type="email"
            autoComplete="username"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="correo@define.pe"
          />

          <CampoTexto
            etiqueta="Contraseña"
            type="password"
            autoComplete="current-password"
            required
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />

          <Boton type="submit" tamaño="grande" cargando={enviando} className="w-full">
            Ingresar
          </Boton>
        </form>

        <p className="mt-4 text-center text-xs text-plomo/50">
          ¿Olvidaste tu contraseña? Pídele a la administradora que la restablezca.
        </p>
      </div>
    </div>
  )
}

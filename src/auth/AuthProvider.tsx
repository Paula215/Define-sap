import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { AuthContext } from './contexto'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    // onAuthStateChange emite el estado inicial, así que no hace falta pedir la
    // sesión por separado.
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, nuevaSesion) => {
      setSession(nuevaSesion)
      setCargando(false)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  const usuarioId = session?.user.id

  const { data: perfil } = useQuery({
    queryKey: ['perfil', usuarioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('perfiles')
        .select('*')
        .eq('id', usuarioId!)
        .maybeSingle()
      if (error) throw error
      return data
    },
    enabled: Boolean(usuarioId),
  })

  const cerrarSesion = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext value={{ session, perfil: perfil ?? null, cargando, cerrarSesion }}>
      {children}
    </AuthContext>
  )
}

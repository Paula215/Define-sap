import { createContext, use } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Database } from '@/tipos/database'

export type Perfil = Database['public']['Tables']['perfiles']['Row']

export type ContextoAuth = {
  session: Session | null
  perfil: Perfil | null
  cargando: boolean
  cerrarSesion: () => Promise<void>
}

export const AuthContext = createContext<ContextoAuth | null>(null)

export function useAuth(): ContextoAuth {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}

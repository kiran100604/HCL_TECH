import { createContext, useContext } from 'react'
import type { AuthResponse, Me } from '../api/types'

export interface AuthState {
  token: string | null
  me: Me | null
  loadingMe: boolean
  signIn: (res: AuthResponse) => void
  signOut: () => void
  refreshMe: () => Promise<unknown>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

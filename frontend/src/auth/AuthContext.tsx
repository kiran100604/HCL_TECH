import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { authStore } from '../api/authStore'
import { getMe } from '../api/endpoints'
import type { AuthResponse } from '../api/types'
import { AuthContext, type AuthState } from './authState'

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(authStore.subscribe, authStore.getToken, authStore.getToken)
  const qc = useQueryClient()

  const meQuery = useQuery({
    queryKey: ['me', token],
    queryFn: getMe,
    enabled: !!token,
    staleTime: 60_000,
    retry: false,
  })

  const signIn = useCallback(
    (res: AuthResponse) => {
      authStore.setToken(res.token)
      qc.setQueryData(['me', res.token], res.user)
    },
    [qc],
  )
  const signOut = useCallback(() => {
    authStore.clear()
    qc.removeQueries({ queryKey: ['me'] })
  }, [qc])
  const refreshMe = useCallback(() => qc.invalidateQueries({ queryKey: ['me'] }), [qc])

  const value = useMemo<AuthState>(
    () => ({
      token,
      me: token ? (meQuery.data ?? null) : null,
      loadingMe: !!token && meQuery.isPending,
      signIn,
      signOut,
      refreshMe,
    }),
    [token, meQuery.data, meQuery.isPending, signIn, signOut, refreshMe],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// The JWT lives in memory and in sessionStorage only (never localStorage, never cookies set by us).
const KEY = 'ss.token'

type Listener = (token: string | null) => void

let token: string | null = readInitial()
const listeners = new Set<Listener>()

function readInitial(): string | null {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export const authStore = {
  getToken(): string | null {
    return token
  },
  setToken(next: string | null): void {
    token = next
    try {
      if (next) sessionStorage.setItem(KEY, next)
      else sessionStorage.removeItem(KEY)
    } catch {
      // storage unavailable: memory only
    }
    listeners.forEach((l) => l(token))
  },
  clear(): void {
    authStore.setToken(null)
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

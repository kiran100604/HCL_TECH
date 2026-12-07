import { authStore } from './authStore'
import type { ErrorBody, FieldError } from './types'

/** True when VITE_USE_MOCKS=true: every request is answered by src/api/mock instead of the network. */
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

/** A non-2xx response, parsed from the contract's `{code, message, fieldErrors}` shape (CONTRACT.md §4). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: FieldError[]

  constructor(status: number, body: ErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = status
    this.code = body.code
    this.fieldErrors = body.fieldErrors ?? []
  }

  /** Field errors as a map, first message per field wins. */
  fieldMap(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const fe of this.fieldErrors) if (!(fe.field in out)) out[fe.field] = fe.message
    return out
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** JSON body, or FormData for multipart uploads. */
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

export type Transport = (path: string, init: RequestInit) => Promise<Response>

const networkTransport: Transport = (path, init) => fetch(path, init)

let mockTransport: Transport | null = null
async function getMockTransport(): Promise<Transport> {
  if (!mockTransport) {
    const mod = await import('./mock')
    mockTransport = mod.mockFetch
  }
  return mockTransport
}

export function toErrorBody(status: number, data: unknown): ErrorBody {
  if (data && typeof data === 'object' && 'code' in data && 'message' in data) {
    const d = data as Partial<ErrorBody>
    return {
      code: String(d.code),
      message: String(d.message),
      fieldErrors: Array.isArray(d.fieldErrors) ? d.fieldErrors : [],
    }
  }
  return {
    code: status === 401 ? 'UNAUTHENTICATED' : 'HTTP_' + status,
    message: status >= 500 ? 'The service is not responding right now. Please try again.' : 'Something went wrong.',
    fieldErrors: [],
  }
}

/** Saves a protected file. A plain link can't send the bearer token. */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${authStore.getToken() ?? ''}` } })
  if (!res.ok) throw new ApiError(res.status, toErrorBody(res.status, null))
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  const served = /filename="?([^";]+)/.exec(res.headers.get('Content-Disposition') ?? '')?.[1]
  link.download = served ?? filename
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * The one fetch wrapper. Adds the bearer token, parses JSON, maps errors to ApiError,
 * and logs the user out on 401. `path` always starts with `/api`.
 */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers }
  const token = authStore.getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let body: BodyInit | undefined
  if (opts.body instanceof FormData) body = opts.body
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }

  const transport = USE_MOCKS ? await getMockTransport() : networkTransport
  let res: Response
  try {
    res = await transport(path, { method: opts.method ?? 'GET', headers, body, signal: opts.signal })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'Could not reach SecureShield. Check your connection and try again.',
    })
  }

  const text = await res.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!res.ok) {
    const err = new ApiError(res.status, toErrorBody(res.status, data))
    // An expired or invalid session: drop the token so the UI shows the signed-out state.
    if (res.status === 401 && token) authStore.clear()
    throw err
  }
  return data as T
}

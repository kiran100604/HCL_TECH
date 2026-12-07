// Small sessionStorage-backed journey state (no secrets, no PAN, no health data).
import type { AddonCode, Member } from '../api/types'

function read<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage unavailable
  }
}

/** The plan the visitor chose before signing in; turned into a saved quote after login/registration. */
export interface PendingSelection {
  planCode: string
  sumInsured: number
  members: Member[]
  addons: AddonCode[]
}
export const pendingSelection = {
  get: () => read<PendingSelection>('ss.pendingSelection'),
  set: (v: PendingSelection | null) => write('ss.pendingSelection', v),
}

/** A quote reference created before registration, passed as `quoteRef` to /api/auth/register. */
export const pendingQuoteRef = {
  get: () => read<string>('ss.pendingQuoteRef'),
  set: (v: string | null) => write('ss.pendingQuoteRef', v),
}

/** Quick-quote inputs, so returning to Home or Register keeps what was typed (SS-B5). */
export interface QuickQuoteDraft {
  members: Member[]
  cover: number
  pin: string
  mobile: string
}
export const quickQuoteDraft = {
  get: () => read<QuickQuoteDraft>('ss.quickQuote'),
  set: (v: QuickQuoteDraft | null) => write('ss.quickQuote', v),
}

/** Plans ticked for comparison (max 3). */
export const compareSelection = {
  get: () => read<string[]>('ss.compare') ?? [],
  set: (v: string[]) => write('ss.compare', v),
}

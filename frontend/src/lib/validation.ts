// Client-side checks that mirror the server rules (spec SS-A1). The server stays the authority:
// its fieldErrors are always shown, even when these checks pass.
import { BUSINESS_DATE } from './businessDate'

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
export const MOBILE_RE = /^[0-9]{10}$/
export const PIN_RE = /^[0-9]{6}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface RegisterFields {
  fullName: string
  email: string
  mobile: string
  password: string
  dob: string
  pan: string
  pinCode: string
  city: string
  consent: boolean
}

export type FieldErrors = Partial<Record<keyof RegisterFields | string, string>>

/** Whole years between an ISO birth date and the business date. */
export function ageOn(dobIso: string, onIso: string = BUSINESS_DATE): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso)
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(onIso)
  if (!m || !t) return null
  const [by, bm, bd] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const [ty, tm, td] = [Number(t[1]), Number(t[2]), Number(t[3])]
  let age = ty - by
  if (tm < bm || (tm === bm && td < bd)) age -= 1
  return age
}

export function panError(pan: string): string | undefined {
  if (!pan) return 'Enter your PAN.'
  if (!PAN_RE.test(pan))
    return `PAN must be 5 letters, 4 digits, 1 letter. You entered ${pan.length} character${pan.length === 1 ? '' : 's'}.`
  return undefined
}

export function passwordError(pw: string): string | undefined {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw))
    return 'Use at least 8 characters with at least one letter and one digit.'
  return undefined
}

export function validateRegister(f: RegisterFields): FieldErrors {
  const e: FieldErrors = {}
  if (f.fullName.trim().length < 2) e.fullName = 'Enter your full name as it appears on your PAN.'
  if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address, for example name@example.com.'
  if (!MOBILE_RE.test(f.mobile)) e.mobile = 'Enter a 10-digit mobile number.'
  const pw = passwordError(f.password)
  if (pw) e.password = pw
  const age = f.dob ? ageOn(f.dob) : null
  if (age === null) e.dob = 'Enter your date of birth.'
  else if (age < 18) e.dob = 'You must be at least 18 years old to buy a policy.'
  else if (age > 100) e.dob = 'Check your date of birth.'
  const pan = panError(f.pan)
  if (pan) e.pan = pan
  if (!PIN_RE.test(f.pinCode)) e.pinCode = 'Enter a 6-digit PIN code.'
  if (!f.city.trim()) e.city = 'Enter your city.'
  if (!f.consent) e.consent = 'Please accept the terms and KYC consent to continue.'
  return e
}

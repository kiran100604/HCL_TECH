// Mock "server" for VITE_USE_MOCKS=true. Answers with real Response objects in the exact CONTRACT.md shapes,
// so client.ts parses mock and live responses through the same code path.
import { parseMembersParam } from '../../lib/members'
import { validateRegister } from '../../lib/validation'
import type {
  AddonCode,
  AuthResponse,
  ErrorBody,
  Me,
  Member,
  PlanCard,
  PlanFilter,
  Quote,
  QuoteRequest,
  RegisterRequest,
} from '../types'
import { ADDONS, GLOSSARY, MOCK_REJECTED_PAN, MOCK_TAKEN_PAN, PLANS, SEED_USERS, type MockUser } from './data'
import { mockBreakdown } from './pricing'

const DELAY = Number(import.meta.env.VITE_MOCK_DELAY_MS ?? 250) || 0
const DB_KEY = 'ss.mockdb'

interface Ctx {
  method: string
  url: URL
  params: string[]
  body: unknown
  me: Me | null
}
type Handler = (ctx: Ctx) => Response | Promise<Response>

// ---------- tiny in-browser "database" (registered users keep no password or full PAN in storage) ----------
interface MockDb {
  users: Me[]
  quotes: Quote[]
  nextUserId: number
  quoteSeq: number
}
const passwords = new Map<number, string>()
const pans = new Map<number, string>()
const mobiles = new Map<number, string>()

function loadDb(): MockDb {
  try {
    const raw = sessionStorage.getItem(DB_KEY)
    if (raw) return JSON.parse(raw) as MockDb
  } catch {
    // ignore
  }
  return { users: [], quotes: [], nextUserId: 100, quoteSeq: 1125 }
}
function saveDb(db: MockDb) {
  try {
    sessionStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    // ignore
  }
}
export function resetMockDb() {
  passwords.clear()
  pans.clear()
  mobiles.clear()
  try {
    sessionStorage.removeItem(DB_KEY)
  } catch {
    // ignore
  }
}

function allUsers(db: MockDb): MockUser[] {
  return [
    ...SEED_USERS,
    ...db.users.map((me) => ({
      me,
      password: passwords.get(me.id) ?? '',
      mobile: mobiles.get(me.id) ?? '',
      pan: pans.get(me.id) ?? null,
    })),
  ]
}

// ---------- helpers ----------
function json(status: number, data: unknown): Response {
  return new Response(data === undefined ? null : JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
function error(status: number, body: ErrorBody): Response {
  return json(status, { fieldErrors: [], ...body })
}
const unauthenticated = () => error(401, { code: 'UNAUTHENTICATED', message: 'Please sign in to continue.' })
const notFound = (what = 'The page or record') => error(404, { code: 'NOT_FOUND', message: `${what} was not found.` })

function tokenFor(me: Me) {
  return `mock-token.${me.id}`
}
function meFromAuth(header: string | null): Me | null {
  const m = /^Bearer mock-token\.(\d+)$/.exec(header ?? '')
  if (!m) return null
  const id = Number(m[1])
  return allUsers(loadDb()).find((u) => u.me.id === id)?.me ?? null
}

function maskPan(pan: string) {
  return `${pan.slice(0, 5)}****${pan.slice(-1)}`
}
function maskMobile(mobile: string) {
  return `${mobile.slice(0, 2)}XXXXXX${mobile.slice(-2)}`
}

function parseCover(v: string | null): number | null {
  if (!v) return null
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

function priced(plan: (typeof PLANS)[number], members: Member[] | null, cover: number | null): PlanCard {
  return { ...plan, pricing: members && cover ? mockBreakdown(plan.code, cover, members) : null }
}

const COVER_SHORT: Record<number, string> = { 500000: '5L', 1000000: '10L', 1500000: '15L', 2000000: '20L', 2500000: '25L' }
const PLAN_SHORT: Record<string, string> = { 'OI-CB': 'CB', 'OI-CP': 'CP', 'BG-FS': 'FS', 'HL-PH': 'PH' }

function validateQuoteBody(b: Partial<QuoteRequest>): Response | null {
  const fieldErrors = []
  if (!b.planCode) fieldErrors.push({ field: 'planCode', message: 'Choose a plan.' })
  if (!b.sumInsured) fieldErrors.push({ field: 'sumInsured', message: 'Choose a cover amount.' })
  if (!Array.isArray(b.members) || b.members.length === 0)
    fieldErrors.push({ field: 'members', message: 'Add at least one member.' })
  if (fieldErrors.length)
    return error(400, { code: 'VALIDATION_FAILED', message: 'Please fix the highlighted fields.', fieldErrors })
  return null
}

// ---------- handlers ----------
const routes: Array<[string, RegExp, Handler]> = [
  [
    'POST',
    /^\/api\/auth\/register$/,
    ({ body }) => {
      const b = (body ?? {}) as Partial<RegisterRequest>
      const fields = {
        fullName: b.fullName ?? '',
        email: b.email ?? '',
        mobile: b.mobile ?? '',
        password: b.password ?? '',
        dob: b.dob ?? '',
        pan: b.pan ?? '',
        pinCode: b.pinCode ?? '',
        city: b.city ?? '',
        consent: b.consent === true,
      }
      const errs = validateRegister(fields)
      if (fields.pan === MOCK_REJECTED_PAN)
        errs.pan = 'This PAN could not be verified with the issuing authority. Check it against your PAN card.'
      const fieldErrors = Object.entries(errs).map(([field, message]) => ({ field, message: message! }))
      if (fieldErrors.length)
        return error(400, { code: 'VALIDATION_FAILED', message: 'Please fix the highlighted fields.', fieldErrors })

      const db = loadDb()
      const users = allUsers(db)
      const email = fields.email.trim().toLowerCase()
      if (users.some((u) => u.me.email.toLowerCase() === email || u.mobile === fields.mobile))
        return error(409, {
          code: 'DUPLICATE_USER',
          message: 'An account with this email or mobile number already exists. Try signing in instead.',
        })
      if (fields.pan === MOCK_TAKEN_PAN || users.some((u) => u.pan === fields.pan))
        return error(409, {
          code: 'DUPLICATE_PAN',
          message: 'This PAN is already registered to another account.',
          fieldErrors: [{ field: 'pan', message: 'This PAN is already registered to another account.' }],
        })

      const me: Me = {
        id: db.nextUserId++,
        fullName: fields.fullName.trim(),
        email,
        mobileMasked: maskMobile(fields.mobile),
        role: 'CUSTOMER',
        kycStatus: 'PENDING',
        mobileVerified: false,
        panMasked: maskPan(fields.pan),
      }
      db.users.push(me)
      passwords.set(me.id, fields.password)
      pans.set(me.id, fields.pan)
      mobiles.set(me.id, fields.mobile)
      saveDb(db)
      return json(201, { token: tokenFor(me), user: me } satisfies AuthResponse)
    },
  ],
  [
    'POST',
    /^\/api\/auth\/login$/,
    ({ body }) => {
      const b = (body ?? {}) as { login?: string; password?: string }
      const login = (b.login ?? '').trim().toLowerCase()
      const user = allUsers(loadDb()).find((u) => u.me.email.toLowerCase() === login || u.mobile === login)
      if (!user || !b.password || user.password !== b.password)
        return error(401, { code: 'UNAUTHENTICATED', message: 'Invalid email/mobile or password' })
      return json(200, { token: tokenFor(user.me), user: user.me } satisfies AuthResponse)
    },
  ],
  [
    'POST',
    /^\/api\/auth\/otp\/verify$/,
    ({ body, me }) => {
      if (!me) return unauthenticated()
      const otp = (body as { otp?: string } | null)?.otp
      if (otp !== '123456')
        return error(400, {
          code: 'VALIDATION_FAILED',
          message: 'Please fix the highlighted fields.',
          fieldErrors: [{ field: 'otp', message: 'That code is not right. Check the SMS and try again.' }],
        })
      const db = loadDb()
      const u = db.users.find((x) => x.id === me.id)
      if (u) {
        u.mobileVerified = true
        u.kycStatus = 'VERIFIED'
        saveDb(db)
      }
      return json(200, { mobileVerified: true })
    },
  ],
  ['GET', /^\/api\/me$/, ({ me }) => (me ? json(200, me) : unauthenticated())],

  [
    'GET',
    /^\/api\/plans$/,
    ({ url }) => {
      const members = parseMembersParam(url.searchParams.get('members'))
      const cover = parseCover(url.searchParams.get('cover'))
      const sort = url.searchParams.get('sort')
      const filters = (url.searchParams.get('filter') ?? '').split(',').filter(Boolean) as PlanFilter[]
      let cards = PLANS.map((p) => priced(p, members, cover))
      if (filters.includes('NO_COPAY')) cards = cards.filter((c) => c.copayPct === 0)
      if (filters.includes('MATERNITY')) cards = cards.filter((c) => c.maternity !== 'Not covered')
      if (filters.includes('RESTORATION')) cards = cards.filter((c) => c.restoration !== 'None')
      if (sort === 'PREMIUM')
        cards.sort(
          (a, b) => (a.pricing?.planPremium ?? Number.MAX_SAFE_INTEGER) - (b.pricing?.planPremium ?? Number.MAX_SAFE_INTEGER),
        )
      else if (sort === 'CASHLESS') cards.sort((a, b) => b.cashlessHospitals - a.cashlessHospitals)
      else if (sort === 'CSR') cards.sort((a, b) => b.csrPct - a.csrPct)
      return json(200, cards)
    },
  ],
  [
    'GET',
    /^\/api\/plans\/compare$/,
    ({ url }) => {
      const codes = (url.searchParams.get('codes') ?? '').split(',').filter(Boolean)
      if (codes.length === 0 || codes.length > 3)
        return error(400, {
          code: 'VALIDATION_FAILED',
          message: 'Choose between 1 and 3 plans to compare.',
          fieldErrors: [{ field: 'codes', message: 'Choose between 1 and 3 plans to compare.' }],
        })
      const members = parseMembersParam(url.searchParams.get('members'))
      const cover = parseCover(url.searchParams.get('cover'))
      const plans: PlanCard[] = []
      for (const code of codes) {
        const p = PLANS.find((x) => x.code === code)
        if (!p) return notFound(`Plan ${code}`)
        plans.push(priced(p, members, cover))
      }
      return json(200, { plans })
    },
  ],
  [
    'POST',
    /^\/api\/quotes\/preview$/,
    ({ body }) => {
      const b = (body ?? {}) as Partial<QuoteRequest>
      const invalid = validateQuoteBody(b)
      if (invalid) return invalid
      const bd = mockBreakdown(b.planCode!, b.sumInsured!, b.members!, (b.addons ?? []) as AddonCode[])
      return bd ? json(200, bd) : notFound(`Plan ${b.planCode}`)
    },
  ],
  ['GET', /^\/api\/addons$/, () => json(200, ADDONS)],
  [
    'POST',
    /^\/api\/quotes$/,
    ({ body, me }) => {
      if (!me) return unauthenticated()
      const b = (body ?? {}) as Partial<QuoteRequest>
      const invalid = validateQuoteBody(b)
      if (invalid) return invalid
      const bd = mockBreakdown(b.planCode!, b.sumInsured!, b.members!, (b.addons ?? []) as AddonCode[])
      if (!bd) return notFound(`Plan ${b.planCode}`)
      if (bd.status !== 'OK')
        return error(409, { code: 'CONFLICT', message: bd.message ?? 'This plan cannot be quoted for these inputs.' })
      const db = loadDb()
      const quote: Quote = {
        quoteRef: `${PLAN_SHORT[bd.planCode] ?? 'QT'}-${COVER_SHORT[bd.sumInsured] ?? 'X'}-2026-${db.quoteSeq++}`,
        validTill: '2026-12-02',
        breakdown: bd,
      }
      db.quotes.push(quote)
      saveDb(db)
      return json(201, quote)
    },
  ],
  [
    'GET',
    /^\/api\/quotes\/([^/]+)$/,
    ({ params, me }) => {
      if (!me) return unauthenticated()
      const q = loadDb().quotes.find((x) => x.quoteRef === decodeURIComponent(params[0]))
      return q ? json(200, q) : notFound('Quote')
    },
  ],
  ['GET', /^\/api\/glossary$/, () => json(200, GLOSSARY)],
]

async function readBody(init: RequestInit): Promise<unknown> {
  if (typeof init.body === 'string') {
    try {
      return JSON.parse(init.body)
    } catch {
      return null
    }
  }
  return init.body ?? null
}

function header(init: RequestInit, name: string): string | null {
  const h = init.headers
  if (!h) return null
  if (h instanceof Headers) return h.get(name)
  const entries = Array.isArray(h) ? h : Object.entries(h)
  const hit = entries.find(([k]) => k.toLowerCase() === name.toLowerCase())
  return hit ? hit[1] : null
}

export async function mockFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (DELAY > 0) await new Promise((r) => setTimeout(r, DELAY))
  const url = new URL(path, 'http://mock.local')
  const method = (init.method ?? 'GET').toUpperCase()
  const body = await readBody(init)
  const me = meFromAuth(header(init, 'Authorization'))
  for (const [m, re, handler] of routes) {
    if (m !== method) continue
    const match = re.exec(url.pathname)
    if (match) return handler({ method, url, params: match.slice(1), body, me })
  }
  return error(404, {
    code: 'NOT_FOUND',
    message: `Mock mode has no data for ${method} ${url.pathname} yet. Turn mocks off to use the real backend.`,
  })
}

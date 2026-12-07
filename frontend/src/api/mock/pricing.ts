// Mock pricing = LOOKUP ONLY. Classifies the family (counting members, picking the eldest) and reads the
// pre-generated PRICE_TABLE. No premium, discount, tax or total is calculated here.
import type { AddonCode, AddonLine, FamilyType, Member, PremiumBreakdown, PricingStatus } from '../types'
import { ADDONS, PLANS } from './data'
import { PRICE_TABLE } from './pricingTable'

const ADULTS = new Set(['SELF', 'SPOUSE', 'FATHER', 'MOTHER'])
const ADDON_ORDER: AddonCode[] = ['CRITICAL_ILLNESS', 'PERSONAL_ACCIDENT', 'OUTPATIENT']

export function familyTypeOf(members: Member[]): FamilyType {
  const adults = members.filter((m) => ADULTS.has(m.relationship)).length
  const children = members.length - adults
  if (adults === 1 && children === 0) return '1A'
  if (adults === 2 && children === 0) return '2A'
  if (adults === 2 && children === 1) return '2A1C'
  if (adults === 2 && children === 2) return '2A2C'
  return 'UNSUPPORTED'
}

export function eldestAgeOf(members: Member[]): number {
  return members.reduce((max, m) => (m.age > max ? m.age : max), 0)
}

function ageBand(eldest: number): string | null {
  if (eldest <= 30) return '18-30'
  if (eldest <= 35) return '31-35'
  if (eldest <= 40) return '36-40'
  if (eldest <= 45) return '41-45'
  if (eldest <= 50) return '46-50'
  return null
}

function unpriced(
  base: Pick<PremiumBreakdown, 'planCode' | 'planName' | 'sumInsured' | 'familyType' | 'eldestAge'>,
  status: Exclude<PricingStatus, 'OK'>,
  message: string,
): PremiumBreakdown {
  return {
    ...base,
    status,
    message,
    basePremium: null,
    familyFactor: null,
    ageFactor: null,
    planPremium: null,
    discountPct: null,
    discount: null,
    addons: [],
    taxPct: null,
    taxes: null,
    total: null,
    monthly: null,
  }
}

const LAKH_LABEL: Record<number, string> = {
  500000: '₹5 lakh',
  1000000: '₹10 lakh',
  1500000: '₹15 lakh',
  2000000: '₹20 lakh',
  2500000: '₹25 lakh',
}

export function mockBreakdown(
  planCode: string,
  sumInsured: number,
  members: Member[],
  addons: AddonCode[] = [],
): PremiumBreakdown | null {
  const plan = PLANS.find((p) => p.code === planCode)
  if (!plan) return null
  const familyType = familyTypeOf(members)
  const eldestAge = eldestAgeOf(members)
  const base = { planCode: plan.code, planName: plan.name, sumInsured, familyType, eldestAge }
  const cover = LAKH_LABEL[sumInsured] ?? `₹${sumInsured}`

  if (eldestAge > 65) return unpriced(base, 'NOT_OFFERED', 'Adults can join between 18 and 65 years of age.')
  if (familyType === 'UNSUPPORTED')
    return unpriced(
      base,
      'NOT_RATED_IN_DEMO',
      'This family combination is not rated in the demo. Rated: 1 adult, 2 adults, or 2 adults with 1 or 2 children.',
    )
  const band = ageBand(eldestAge)
  if (!band)
    return unpriced(base, 'NOT_RATED_IN_DEMO', 'Premiums for an eldest member aged 51 to 65 are not rated in this demo.')
  if (sumInsured > 2000000)
    return unpriced(
      base,
      'NOT_RATED_IN_DEMO',
      `Cover of ${cover} is not rated in the demo. Cover above ₹20 lakh needs medical tests and an underwriter review.`,
    )
  if (plan.code === 'HL-PH' && sumInsured === 500000)
    return unpriced(base, 'NOT_OFFERED', `${plan.name} is not offered for ${cover} cover.`)

  const row = PRICE_TABLE[`${plan.code}|${sumInsured}|${familyType}|${band}`]
  if (!row) return unpriced(base, 'NOT_RATED_IN_DEMO', `${plan.name} has no demo rate for ${cover} cover.`)

  const chosen = ADDON_ORDER.filter((c) => addons.includes(c))
  const [total, monthly] = row.totals[chosen.join('+')]
  const addonLines: AddonLine[] = chosen.map((c) => {
    const a = ADDONS.find((x) => x.code === c)!
    return { code: a.code, name: a.name, price: a.price }
  })
  return {
    ...base,
    status: 'OK',
    message: null,
    basePremium: row.basePremium,
    familyFactor: row.familyFactor,
    ageFactor: row.ageFactor,
    planPremium: row.planPremium,
    discountPct: 5,
    discount: row.discount,
    addons: addonLines,
    taxPct: 0,
    taxes: 0,
    total,
    monthly,
  }
}

import { describe, expect, it } from 'vitest'
import type { Member } from '../types'
import { mockBreakdown } from './pricing'

const KULKARNI: Member[] = [
  { relationship: 'SELF', age: 35 },
  { relationship: 'SPOUSE', age: 33 },
  { relationship: 'SON', age: 6 },
]

describe('mock pricing lookup reproduces the spec §3.12 numbers', () => {
  it.each([
    ['BG-FS', 1000000, 21417],
    ['OI-CP', 1000000, 19239],
    ['HL-PH', 1000000, 27951],
    ['OI-CB', 1000000, 14883],
    ['BG-FS', 2000000, 29948],
  ])('%s at %i → plan premium %i', (code, cover, expected) => {
    expect(mockBreakdown(code, cover, KULKARNI)?.planPremium).toBe(expected)
  })

  it('Family Shield 10L with critical illness + personal accident = 23,296 (≈1,941/month)', () => {
    const b = mockBreakdown('BG-FS', 1000000, KULKARNI, ['CRITICAL_ILLNESS', 'PERSONAL_ACCIDENT'])!
    expect(b).toMatchObject({
      status: 'OK',
      familyType: '2A1C',
      eldestAge: 35,
      basePremium: 11800,
      familyFactor: 1.65,
      ageFactor: 1.1,
      planPremium: 21417,
      discountPct: 5,
      discount: 1071,
      taxPct: 0,
      taxes: 0,
      total: 23296,
      monthly: 1941,
    })
    expect(b.addons.map((a) => [a.code, a.price])).toEqual([
      ['CRITICAL_ILLNESS', 2300],
      ['PERSONAL_ACCIDENT', 650],
    ])
  })

  it('without add-ons the total is 20,346 (contract §5 note)', () => {
    expect(mockBreakdown('BG-FS', 1000000, KULKARNI)?.total).toBe(20346)
  })

  it('Premier Health at 5L is NOT_OFFERED with every number null', () => {
    const b = mockBreakdown('HL-PH', 500000, KULKARNI)!
    expect(b.status).toBe('NOT_OFFERED')
    expect(b.message).toMatch(/not offered/i)
    expect([b.planPremium, b.total, b.monthly, b.basePremium]).toEqual([null, null, null, null])
  })

  it('eldest 55 and above-20L cover are NOT_RATED_IN_DEMO', () => {
    expect(mockBreakdown('BG-FS', 1000000, [{ relationship: 'SELF', age: 55 }])?.status).toBe('NOT_RATED_IN_DEMO')
    expect(mockBreakdown('BG-FS', 2500000, KULKARNI)?.status).toBe('NOT_RATED_IN_DEMO')
  })

  it('1 adult + child is not rated', () => {
    const b = mockBreakdown('BG-FS', 1000000, [
      { relationship: 'SELF', age: 35 },
      { relationship: 'SON', age: 6 },
    ])!
    expect(b.familyType).toBe('UNSUPPORTED')
    expect(b.status).toBe('NOT_RATED_IN_DEMO')
  })
})

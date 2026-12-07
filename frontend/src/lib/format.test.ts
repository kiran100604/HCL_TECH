import { describe, expect, it } from 'vitest'
import { formatDate, formatFactor, formatINR, formatLakh, formatLakhShort, formatSignedINR } from './format'

describe('formatINR', () => {
  it('uses en-IN grouping', () => {
    expect(formatINR(21417)).toBe('₹21,417')
    expect(formatINR(112500)).toBe('₹1,12,500')
    expect(formatINR(125000)).toBe('₹1,25,000')
    expect(formatINR(10000000)).toBe('₹1,00,00,000')
  })
  it('handles small values and zero', () => {
    expect(formatINR(0)).toBe('₹0')
    expect(formatINR(650)).toBe('₹650')
  })
  it('formats negatives with a minus sign', () => {
    expect(formatINR(-1071)).toBe('−₹1,071')
  })
})

describe('formatSignedINR', () => {
  it('prefixes a plus for increases and a minus for decreases', () => {
    expect(formatSignedINR(8531)).toBe('+₹8,531')
    expect(formatSignedINR(-2300)).toBe('−₹2,300')
    expect(formatSignedINR(0)).toBe('₹0')
  })
})

describe('formatDate', () => {
  it('formats ISO dates as "26 Nov 2026"', () => {
    expect(formatDate('2026-11-26')).toBe('26 Nov 2026')
    expect(formatDate('2027-01-05')).toBe('5 Jan 2027')
    expect(formatDate('2026-12-25')).toBe('25 Dec 2026')
  })
  it('accepts date-times and leaves garbage untouched', () => {
    expect(formatDate('2026-11-20T10:02:00')).toBe('20 Nov 2026')
    expect(formatDate('not a date')).toBe('not a date')
    expect(formatDate('2026-13-01')).toBe('2026-13-01')
  })
})

describe('lakh and factor helpers', () => {
  it('formats sums insured', () => {
    expect(formatLakhShort(1000000)).toBe('₹10L')
    expect(formatLakh(2000000)).toBe('₹20 lakh')
  })
  it('shows factors with two decimals', () => {
    expect(formatFactor(1.1)).toBe('1.10')
    expect(formatFactor(1.65)).toBe('1.65')
  })
})

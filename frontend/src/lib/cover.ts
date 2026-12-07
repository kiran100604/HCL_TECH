import type { SumInsured } from '../api/types'

/** CONTRACT.md §2: 5L–25L. Above 20L is quoted only as an underwriting referral. */
export const COVER_OPTIONS: SumInsured[] = [500000, 1000000, 1500000, 2000000, 2500000]

export function isValidCover(n: number): n is SumInsured {
  return (COVER_OPTIONS as number[]).includes(n)
}

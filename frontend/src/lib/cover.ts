import type { SumInsured } from '../api/types'

/** CONTRACT.md §2 / spec SS-B1: 5, 10 or 20 lakh. */
export const COVER_OPTIONS: SumInsured[] = [500000, 1000000, 2000000]

export function isValidCover(n: number): n is SumInsured {
  return (COVER_OPTIONS as number[]).includes(n)
}

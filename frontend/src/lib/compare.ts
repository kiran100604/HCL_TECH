export type Better = 'low' | 'high'

/** Indexes of the best value(s) in a row. No highlight when every value ties or values are missing. */
export function bestIndexes(values: (number | null | undefined)[], better: Better): number[] {
  const known = values.filter((v): v is number => typeof v === 'number')
  if (known.length < 2) return []
  const target = better === 'low' ? Math.min(...known) : Math.max(...known)
  if (known.every((v) => v === target)) return []
  return values.flatMap((v, i) => (v === target ? [i] : []))
}

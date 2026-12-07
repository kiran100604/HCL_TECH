export function monthsLabel(months: number): string {
  if (months === 0) return 'None'
  if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`
  return `${months} months`
}

export function copayLabel(pct: number): string {
  return pct === 0 ? 'None' : `${pct}%`
}

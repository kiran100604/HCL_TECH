// Display-only helpers. They format numbers the server sent; they never compute money.

const INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** 21417 → "₹21,417"; 112500 → "₹1,12,500" (Indian digit grouping). */
export function formatINR(amount: number): string {
  if (amount < 0) return `−₹${INR.format(-amount)}`
  return `₹${INR.format(amount)}`
}

/** Signed form for "what changed" cues: 8531 → "+₹8,531", -2300 → "−₹2,300", 0 → "₹0". */
export function formatSignedINR(delta: number): string {
  if (delta > 0) return `+${formatINR(delta)}`
  return formatINR(delta)
}

/** 1000000 → "₹10L"; 2500000 → "₹25L". For the contract's lakh-sized sums insured. */
export function formatLakhShort(amount: number): string {
  if (amount % 100000 === 0) return `₹${amount / 100000}L`
  return formatINR(amount)
}

/** 1000000 → "₹10 lakh". */
export function formatLakh(amount: number): string {
  if (amount % 100000 === 0) return `₹${amount / 100000} lakh`
  return formatINR(amount)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-11-26" → "26 Nov 2026". Parsed by hand, so no time-zone shift. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  const month = MONTHS[Number(m[2]) - 1]
  if (!month) return iso
  return `${Number(m[3])} ${month} ${m[1]}`
}

/** Factors as the server sent them: 1.1 → "1.10", 1.65 → "1.65". */
export function formatFactor(f: number): string {
  return f.toFixed(2)
}

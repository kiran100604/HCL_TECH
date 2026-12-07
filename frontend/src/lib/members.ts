import type { Member, Relationship } from '../api/types'

export const RELATIONSHIPS: Relationship[] = ['SELF', 'SPOUSE', 'SON', 'DAUGHTER', 'FATHER', 'MOTHER']

export const RELATIONSHIP_LABEL: Record<Relationship, string> = {
  SELF: 'Self',
  SPOUSE: 'Spouse',
  SON: 'Son',
  DAUGHTER: 'Daughter',
  FATHER: 'Father',
  MOTHER: 'Mother',
}

/** `SELF:35,SPOUSE:33,SON:6` → Member[]. Returns null if any part is malformed. */
export function parseMembersParam(raw: string | null | undefined): Member[] | null {
  if (!raw) return null
  const out: Member[] = []
  for (const part of raw.split(',')) {
    const [rel, ageStr] = part.split(':')
    const age = Number(ageStr)
    if (!RELATIONSHIPS.includes(rel as Relationship) || !ageStr || !Number.isInteger(age) || age < 0 || age > 120)
      return null
    out.push({ relationship: rel as Relationship, age })
  }
  return out.length ? out : null
}

export function describeMembers(members: Member[]): string {
  return members.map((m) => `${RELATIONSHIP_LABEL[m.relationship]} ${m.age}`).join(', ')
}

const CHILD = new Set<Relationship>(['SON', 'DAUGHTER'])

/** Quick-quote member rows: ages and the family shape the quote supports (self, spouse, up to two children). */
export function validateMembers(rows: { relationship: Relationship; age: string }[]): Record<number, string> & { form?: string } {
  const errs: Record<number, string> & { form?: string } = {}
  rows.forEach((r, i) => {
    const age = Number(r.age)
    if (r.age.trim() === '' || !Number.isInteger(age)) errs[i] = 'Enter the age in whole years.'
    else if (CHILD.has(r.relationship) && (age < 0 || age > 25)) errs[i] = 'Children can be covered from 0 to 25 years.'
    else if (!CHILD.has(r.relationship) && (age < 18 || age > 99)) errs[i] = 'Adults must be 18 or older.'
  })
  const count = (rel: Relationship) => rows.filter((r) => r.relationship === rel).length
  if (count('SELF') > 1) errs.form = 'Add yourself only once.'
  else if (count('SPOUSE') > 1) errs.form = 'Add only one spouse.'
  else if (rows.filter((r) => CHILD.has(r.relationship)).length > 2) errs.form = 'You can cover up to two children.'
  else if (rows.length === 0) errs.form = 'Add at least one person to cover.'
  return errs
}

import type { Role } from '../api/types'

export const CUSTOMER: Role[] = ['CUSTOMER']
export const CLAIM_STAFF: Role[] = ['CLAIMS_OFFICER', 'SENIOR_CLAIMS_MANAGER']

/** "UNDER_REVIEW" -> "Under review". */
export const label = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replaceAll('_', ' ')

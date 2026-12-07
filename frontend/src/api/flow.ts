// Endpoints for the browse -> details -> sign in -> "My insurance" flow.
import { apiRequest } from './client'

export interface ClaimRulesInfo {
  planName: string
  insurer: string
  version: string
  initialWaitDays: number
  pedWaitMonths: number
  nonPayable: string[]
  copayPct: number
  roomRentRule: string
  officerLimit: number
}
export interface UnfinishedProposal {
  id: number
  status: 'DRAFT' | 'ACCEPTED'
  quoteRef: string
  planName: string
  amountDue: number
  validTill: string
}

export const getClaimRules = (code: string) =>
  apiRequest<ClaimRulesInfo>(`/api/plans/${encodeURIComponent(code)}/claim-rules`)
export const getUnfinished = () => apiRequest<UnfinishedProposal[]>('/api/proposals')

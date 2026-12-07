import { apiRequest } from './client'

export interface GuideRequest {
  policyId?: number
  memberId?: number
  planCode?: string
  sumInsured?: number
  boughtOn?: string
  declared?: boolean
  condition: string
  admissionDate: string
  mode: 'CASHLESS' | 'REIMBURSEMENT'
  bill: number
  consumables: number
}
export interface Guide {
  planName: string
  planCode: string
  wordingVersion: string
  maternity: string | null
  eligible: boolean | null
  payableAmount: number | null
  youPay: number | null
  declared: boolean
  rules: { status: 'PASS' | 'FAIL' | 'LIMIT' | 'INFO'; title: string; detail: string }[]
  documents: { name: string; when: string }[]
  routedTo: string
  firstPayableDate: string
}

export const getClaimGuide = (body: GuideRequest) => apiRequest<Guide>('/api/claim-guide', { method: 'POST', body })

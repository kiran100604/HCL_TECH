// One typed function per endpoint in docs/CONTRACT.md §6, in contract order.
import { apiRequest } from './client'
import type {
  Addon,
  AdvisorRequest,
  AdvisorResponse,
  AiInteraction,
  AuthResponse,
  CancelPreview,
  CancelResponse,
  Claim,
  ClaimDecisionRequest,
  CompareQuery,
  CompareResponse,
  CreateClaimRequest,
  CreateProposalRequest,
  GlossaryEntry,
  KnowledgeAnswer,
  KnowledgeAskRequest,
  KnowledgeDocument,
  LoginRequest,
  Me,
  Member,
  Metrics,
  OtpVerifyRequest,
  OtpVerifyResponse,
  Page,
  Payment,
  PaymentRequest,
  PlanCard,
  PlansQuery,
  PolicyDetail,
  PolicySummary,
  PremiumBreakdown,
  Proposal,
  Quote,
  QuoteRequest,
  RegisterRequest,
  StaffQueue,
  SubmitProposalRequest,
  UpdateProposalRequest,
} from './types'

/** `[{SELF,35},{SPOUSE,33}]` → `SELF:35,SPOUSE:33` (CONTRACT.md §5). */
export function membersToParam(members: Member[]): string {
  return members.map((m) => `${m.relationship}:${m.age}`).join(',')
}

/** Builds a query string, leaving `:` and `,` readable (both are legal in a query). */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const parts: string[] = []
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    const enc = encodeURIComponent(String(v)).replace(/%3A/gi, ':').replace(/%2C/gi, ',')
    parts.push(`${encodeURIComponent(k)}=${enc}`)
  }
  return parts.length ? `?${parts.join('&')}` : ''
}

const id = (v: number | string) => encodeURIComponent(String(v))

// ---------- Identity ----------
export const register = (body: RegisterRequest) =>
  apiRequest<AuthResponse>('/api/auth/register', { method: 'POST', body })
export const login = (body: LoginRequest) => apiRequest<AuthResponse>('/api/auth/login', { method: 'POST', body })
export const verifyOtp = (body: OtpVerifyRequest) =>
  apiRequest<OtpVerifyResponse>('/api/auth/otp/verify', { method: 'POST', body })
export const getMe = () => apiRequest<Me>('/api/me')

// ---------- Catalogue and quotes ----------
export const getPlans = (q: PlansQuery = {}) =>
  apiRequest<PlanCard[]>(
    '/api/plans' +
      qs({
        members: q.members?.length ? membersToParam(q.members) : undefined,
        cover: q.cover,
        pin: q.pin,
        sort: q.sort,
        filter: q.filter?.length ? q.filter.join(',') : undefined,
      }),
  )
export const comparePlans = (q: CompareQuery) =>
  apiRequest<CompareResponse>(
    '/api/plans/compare' +
      qs({
        codes: q.codes.join(','),
        members: q.members?.length ? membersToParam(q.members) : undefined,
        cover: q.cover,
      }),
  )
export const previewQuote = (body: QuoteRequest) =>
  apiRequest<PremiumBreakdown>('/api/quotes/preview', { method: 'POST', body })
export const getAddons = () => apiRequest<Addon[]>('/api/addons')
export const createQuote = (body: QuoteRequest) => apiRequest<Quote>('/api/quotes', { method: 'POST', body })
export const getQuote = (ref: string) => apiRequest<Quote>(`/api/quotes/${id(ref)}`)
export const getGlossary = () => apiRequest<GlossaryEntry[]>('/api/glossary')

// ---------- Proposal and underwriting ----------
export const createProposal = (body: CreateProposalRequest) =>
  apiRequest<Proposal>('/api/proposals', { method: 'POST', body })
export const updateProposal = (proposalId: number, body: UpdateProposalRequest) =>
  apiRequest<Proposal>(`/api/proposals/${id(proposalId)}`, { method: 'PUT', body })
export const submitProposal = (proposalId: number, body: SubmitProposalRequest = { declarationsAccepted: true }) =>
  apiRequest<Proposal>(`/api/proposals/${id(proposalId)}/submit`, { method: 'POST', body })
export const getProposal = (proposalId: number) => apiRequest<Proposal>(`/api/proposals/${id(proposalId)}`)

// ---------- Payment and policy ----------
export const createPayment = (body: PaymentRequest, idempotencyKey: string) =>
  apiRequest<Payment>('/api/payments', { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } })
export const getPolicies = () => apiRequest<PolicySummary[]>('/api/policies')
export const getPolicy = (policyId: number) => apiRequest<PolicyDetail>(`/api/policies/${id(policyId)}`)
export const getCancelPreview = (policyId: number) =>
  apiRequest<CancelPreview>(`/api/policies/${id(policyId)}/cancel-preview`)
export const cancelPolicy = (policyId: number) =>
  apiRequest<CancelResponse>(`/api/policies/${id(policyId)}/cancel`, { method: 'POST', body: { confirm: true } })

// ---------- Claims ----------
export const createClaim = (body: CreateClaimRequest) => apiRequest<Claim>('/api/claims', { method: 'POST', body })
export const getClaims = () => apiRequest<Claim[]>('/api/claims')
export const getClaim = (claimId: number) => apiRequest<Claim>(`/api/claims/${id(claimId)}`)
export const uploadClaimDocument = (claimId: number, type: string, file: File) => {
  const form = new FormData()
  form.append('type', type)
  form.append('file', file)
  return apiRequest<Claim>(`/api/claims/${id(claimId)}/documents`, { method: 'POST', body: form })
}
export const getStaffClaims = (queue: StaffQueue = 'mine') => apiRequest<Claim[]>('/api/staff/claims' + qs({ queue }))
export const decideClaim = (claimId: number, body: ClaimDecisionRequest) =>
  apiRequest<Claim>(`/api/claims/${id(claimId)}/decision`, { method: 'POST', body })

// ---------- AI ----------
export const askKnowledge = (body: KnowledgeAskRequest) =>
  apiRequest<KnowledgeAnswer>('/api/ai/knowledge/ask', { method: 'POST', body })
export const askAdvisor = (body: AdvisorRequest) =>
  apiRequest<AdvisorResponse>('/api/ai/advisor', { method: 'POST', body })

// ---------- Admin and evidence ----------
export const getAdminMetrics = () => apiRequest<Metrics>('/api/admin/metrics')
export const getAiInteractions = (params: { module?: string; page?: number; size?: number } = {}) =>
  apiRequest<Page<AiInteraction>>('/api/admin/ai-interactions' + qs(params))
export const getKnowledgeDocuments = () => apiRequest<KnowledgeDocument[]>('/api/knowledge/documents')
export const reindexKnowledgeDocument = (docId: number | string) =>
  apiRequest<KnowledgeDocument>(`/api/knowledge/documents/${id(docId)}/reindex`, { method: 'POST' })

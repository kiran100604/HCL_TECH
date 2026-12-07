// TypeScript mirror of docs/CONTRACT.md §3–§6. Field names and shapes are copied verbatim from the contract.
// Money is whole rupees as `number`; dates are ISO `YYYY-MM-DD` strings.

// ---------- §3 Enums ----------
export type Role = 'CUSTOMER' | 'CLAIMS_OFFICER' | 'SENIOR_CLAIMS_MANAGER' | 'UNDERWRITER' | 'ADMIN'
export type Relationship = 'SELF' | 'SPOUSE' | 'SON' | 'DAUGHTER' | 'FATHER' | 'MOTHER'
export type FamilyType = '1A' | '2A' | '2A1C' | '2A2C' | 'UNSUPPORTED'
export type PricingStatus = 'OK' | 'NOT_OFFERED' | 'NOT_RATED_IN_DEMO'
export type AddonCode = 'CRITICAL_ILLNESS' | 'PERSONAL_ACCIDENT' | 'OUTPATIENT'
export type Condition =
  | 'HYPERTENSION'
  | 'DIABETES'
  | 'ASTHMA'
  | 'THYROID'
  | 'CANCER'
  | 'HEART_DISEASE'
  | 'KIDNEY_DISEASE'
  | 'HIV'
  | 'OTHER'
export type ProposalStatus = 'DRAFT' | 'ACCEPTED' | 'REFERRED' | 'DECLINED'
export type PaymentMethod = 'UPI' | 'CARD' | 'NETBANKING'
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED'
export type PolicyStatus = 'ACTIVE' | 'CANCELLED' | 'EXPIRED'
export type ClaimMode = 'CASHLESS' | 'REIMBURSEMENT'
export type ClaimStatus =
  | 'SUBMITTED'
  | 'DOCUMENTS_PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SETTLED'
export type DocStatus = 'DUE' | 'RECEIVED' | 'DUE_AFTER_DISCHARGE'
export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW'
export type AdvisorIntent = 'RECOMMEND' | 'COVERAGE_GUARANTEE' | 'OTHER'

/** Plan codes from CONTRACT.md §3. Typed as string so unknown future codes from the server still flow through. */
export type PlanCode = 'OI-CB' | 'OI-CP' | 'BG-FS' | 'HL-PH' | (string & {})

/** Sum insured values offered online (CONTRACT.md §2). */
export type SumInsured = 500000 | 1000000 | 2000000

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'AUTHORITY_EXCEEDED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PROPOSAL_NOT_ACCEPTED'
  | 'ALREADY_PAID'
  | 'DUPLICATE_PAN'
  | 'DUPLICATE_USER'
  | 'RATE_LIMITED'
  | 'AI_UNAVAILABLE'

// ---------- §4 Errors and paging ----------
export interface FieldError {
  field: string
  message: string
}
export interface ErrorBody {
  code: ErrorCode | (string & {})
  message: string
  fieldErrors?: FieldError[]
}
export interface Page<T> {
  items: T[]
  page: number
  size: number
  total: number
}

// ---------- §5 Shared objects ----------
export interface Member {
  relationship: Relationship
  age: number
}

export interface AddonLine {
  code: AddonCode
  name: string
  price: number
}

/** When status is NOT_OFFERED / NOT_RATED_IN_DEMO every number is null and `message` explains why. */
export interface PremiumBreakdown {
  status: PricingStatus
  message: string | null
  planCode: PlanCode
  planName: string
  sumInsured: number
  familyType: FamilyType
  eldestAge: number
  basePremium: number | null
  familyFactor: number | null
  ageFactor: number | null
  planPremium: number | null
  discountPct: number | null
  discount: number | null
  addons: AddonLine[]
  taxPct: number | null
  taxes: number | null
  total: number | null
  monthly: number | null
}

export interface PlanCard {
  code: PlanCode
  name: string
  insurer: string
  copayPct: number
  roomRentRule: string
  pedWaitingMonths: number
  restoration: string
  maternity: string
  cashlessHospitals: number
  csrPct: number
  popular: boolean
  /** Present when members + cover were given. */
  pricing?: PremiumBreakdown | null
}

// ---------- §6 Identity ----------
export interface Me {
  id: number
  fullName: string
  email: string
  mobileMasked: string
  role: Role
  kycStatus: 'VERIFIED' | 'PENDING'
  mobileVerified: boolean
  panMasked: string | null
  /** 100000 for CLAIMS_OFFICER, null = unlimited for SENIOR_CLAIMS_MANAGER, absent for others. */
  authorityLimit?: number | null
}

export interface RegisterRequest {
  fullName: string
  email: string
  mobile: string
  password: string
  dob: string
  pan: string
  pinCode: string
  city: string
  consent: true
  quoteRef?: string
}
export interface LoginRequest {
  login: string
  password: string
}
export interface AuthResponse {
  token: string
  user: Me
}
export interface OtpVerifyRequest {
  otp: string
}
export interface OtpVerifyResponse {
  mobileVerified: true
}

// ---------- §6 Catalogue and quotes ----------
export type PlanSort = 'PREMIUM' | 'CASHLESS' | 'CSR'
export type PlanFilter = 'NO_COPAY' | 'MATERNITY' | 'RESTORATION'

export interface PlansQuery {
  /** Query-string form: `SELF:35,SPOUSE:33,SON:6`. */
  members?: Member[]
  cover?: number
  pin?: string
  sort?: PlanSort
  filter?: PlanFilter[]
}
export interface CompareQuery {
  codes: PlanCode[]
  members?: Member[]
  cover?: number
}
export interface CompareResponse {
  plans: PlanCard[]
}
export interface QuoteRequest {
  planCode: PlanCode
  sumInsured: number
  members: Member[]
  addons: AddonCode[]
}
export interface Addon {
  code: AddonCode
  name: string
  price: number
  description: string
}
export interface Quote {
  quoteRef: string
  validTill: string
  breakdown: PremiumBreakdown
}
export interface GlossaryEntry {
  term: string
  definition: string
}

// ---------- §6 Proposal and underwriting ----------
export interface ProposalMember {
  name: string
  dob: string
  relationship: Relationship
  hasCondition: boolean
  condition: Condition | null
  conditionOther: string | null
  sinceYear: number | null
}
export interface Nominee {
  name: string
  relationship: string
  dob: string
  sharePct?: number
}
export interface Address {
  line1: string
  city: string
  pinCode: string
}
export interface Reason {
  code: string
  message: string
}
export interface Proposal {
  id: number
  quoteRef: string
  status: ProposalStatus
  reasons: Reason[]
  nextStep: string | null
  amountDue: number | null
  planCode?: PlanCode
  planName?: string
  sumInsured?: number
  quoteMembers?: Member[]
  members: ProposalMember[]
  nominee: Nominee | null
  address: Address | null
}
export interface CreateProposalRequest {
  quoteRef: string
}
export interface UpdateProposalRequest {
  members: ProposalMember[]
  nominee: Nominee
  address: Address
}
export interface SubmitProposalRequest {
  declarationsAccepted: true
}

// ---------- §6 Payment and policy ----------
export interface PaymentRequest {
  proposalId: number
  method: PaymentMethod
  upiId?: string
  cardNumber?: string
  bankCode?: string
}
export interface Payment {
  paymentId: number
  status: PaymentStatus
  amount: number
  gatewayRef: string | null
  failureReason: string | null
  policy: { policyId: number; policyNo: string } | null
}
export interface PolicyMember {
  memberId: number
  name: string
  relationship: Relationship
}
export interface PolicySummary {
  id: number
  policyNo: string
  planCode: PlanCode
  planName: string
  status: PolicyStatus
  startDate: string
  endDate: string
  sumInsured: number
  premiumPaid: number
  wordingVersion: string
  freeLookEnd: string
  renewalInDays: number
  members: PolicyMember[]
  insurer?: string
  displayStatus?: PolicyStatus | 'STARTS_LATER'
}
export interface PolicyDetail extends PolicySummary {
  addons?: { code: string; name: string; price: number }[]
  nominee: { name: string; relationship: string; sharePct: number } | null
}
export interface CancelPreview {
  eligible: boolean
  refund: number | null
  daysInForce: number
  premiumPaid: number
  reason: string | null
}
export interface CancelResponse {
  status: 'CANCELLED'
  refund: number
}

// ---------- §6 Claims ----------
export interface CreateClaimRequest {
  policyId: number
  memberId: number
  hospital: string
  admissionDate: string
  mode: ClaimMode
  estimate: number
  condition?: string
  accident: boolean
  nonPayableItems?: { category: 'CONSUMABLES'; amount: number }[]
  hospitalCity?: string
}
export interface EligibilityReason {
  code: string
  message: string
  section: string | null
  version: string | null
}
export interface Eligibility {
  eligible: boolean
  payableAmount: number | null
  reasons: EligibilityReason[]
}
export interface ClaimDocument {
  id: number
  type: string
  status: DocStatus
  hasFile?: boolean
}
export interface ClaimEvent {
  at: string
  status: ClaimStatus
  label: string
}
export interface Claim {
  id: number
  claimNo: string
  policyId: number
  policyNo: string
  planName?: string
  decisionNote?: string | null
  memberName: string
  hospital: string
  admissionDate: string
  mode: ClaimMode
  estimate: number
  status: ClaimStatus
  eligibility: Eligibility | null
  routedTo: Role | null
  decision: 'APPROVE' | 'REJECT' | null
  decidedBy: string | null
  decidedAt: string | null
  documents: ClaimDocument[]
  events: ClaimEvent[]
}
export type StaffQueue = 'mine' | 'all'
export interface ClaimDecisionRequest {
  decision: 'APPROVE' | 'REJECT'
  note: string
}

// ---------- §6 AI ----------
export interface AiFallback {
  fallback: true
  message: string
  link: string
}
export interface KnowledgeAskRequest {
  question: string
  policyId?: number
  planCode?: PlanCode
  conversationId?: string
}
export interface KnowledgeSource {
  id: number
  documentTitle: string
  version: string
  section: string
  effectiveDate: string
}
export interface ResolvedScope {
  planCode: PlanCode | null
  planName: string | null
  asOf: string
  wordingVersion: string | null
  audience: 'CUSTOMER' | 'STAFF'
}
export interface KnowledgeAnswerOk {
  fallback: false
  mode?: 'GENERATIVE' | 'EXTRACTIVE'
  conversationId: string
  answer: string
  confidence: Confidence
  followUpRequired: boolean
  nextStep: string | null
  sources: KnowledgeSource[]
  resolvedScope: ResolvedScope
}
export type KnowledgeAnswer = KnowledgeAnswerOk | AiFallback

export interface AdvisorRequest {
  message: string
  conversationId?: string
}
export interface AdvisorKeyFacts {
  pedWaitingMonths?: number
  copayPct?: number
  maternity?: string
  cashlessHospitals?: number
}
export interface AdvisorRecommendation {
  rank: number
  planId: PlanCode
  insurer: string
  planName: string
  annualPremium: number
  monthlyPremium: number
  withinBudget: boolean
  flags: string[]
  reason: string
  keyFacts: AdvisorKeyFacts
}
export interface ExcludedPlan {
  planId: PlanCode
  planName: string
  why: string
}
export interface AdvisorResponseOk {
  fallback: false
  mode?: 'GENERATIVE' | 'RULES'
  notes?: string[]
  conversationId: string
  intent: AdvisorIntent
  interpretedRequirement: string | null
  members: number[]
  coverAmount: number | null
  budget: number | null
  clarifyingQuestion: string | null
  recommendations: AdvisorRecommendation[]
  excludedPlans: ExcludedPlan[]
  disclaimer: string
}
export type AdvisorResponse = AdvisorResponseOk | AiFallback

// ---------- §6 Admin and evidence ----------
export interface Metrics {
  ai: {
    total: number
    byModule: Record<string, number>
    fallbackRate: number
    notFoundRate: number
    avgLatencyMs: number
    p95LatencyMs: number
    confidence: Record<Confidence, number>
    guardrailBlocks: number
  }
  business: {
    quotes: number
    proposals: Partial<Record<'ACCEPTED' | 'REFERRED' | 'DECLINED', number>>
    payments: { SUCCESS: number; FAILED: number; duplicatesPrevented: number }
    policies: number
    claims: { total: number; autoRoutedToSenior: number }
  }
}
export interface AiInteraction {
  id: number
  module: string
  questionMasked: string
  confidence: Confidence | null
  sources: unknown
  latencyMs: number
  fallback: boolean
  outcome?: string
  createdAt: string
}
/** The contract lists these endpoints without a response shape; kept loose until it does. */
export type KnowledgeDocument = Record<string, unknown>

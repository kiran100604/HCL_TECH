// Contract-shaped fixtures for mock mode. Plan facts are the spec §3.12 sample catalogue (invented data).
import type { Addon, GlossaryEntry, Me, PlanCard } from '../types'

export type PlanFacts = Omit<PlanCard, 'pricing'>

export const PLANS: PlanFacts[] = [
  {
    code: 'OI-CB',
    name: 'Care Basic',
    insurer: 'Orion Insurance',
    copayPct: 10,
    roomRentRule: 'Up to ₹5,000 a day',
    pedWaitingMonths: 36,
    restoration: 'None',
    maternity: 'Not covered',
    cashlessHospitals: 6200,
    csrPct: 94,
    popular: false,
  },
  {
    code: 'OI-CP',
    name: 'Care Plus',
    insurer: 'Orion Insurance',
    copayPct: 0,
    roomRentRule: 'Single private room',
    pedWaitingMonths: 36,
    restoration: 'Once a year',
    maternity: 'Not covered',
    cashlessHospitals: 6200,
    csrPct: 94,
    popular: false,
  },
  {
    code: 'BG-FS',
    name: 'Family Shield',
    insurer: 'Bluecrest General',
    copayPct: 0,
    roomRentRule: 'Any room',
    pedWaitingMonths: 24,
    restoration: 'Once a year',
    maternity: 'Not covered',
    cashlessHospitals: 9800,
    csrPct: 96,
    popular: true,
  },
  {
    code: 'HL-PH',
    name: 'Premier Health',
    insurer: 'Harbor Life',
    copayPct: 0,
    roomRentRule: 'Any room',
    pedWaitingMonths: 12,
    restoration: 'Unlimited',
    maternity: 'After 2 years, up to ₹50,000',
    cashlessHospitals: 11500,
    csrPct: 97,
    popular: false,
  },
]

export const ADDONS: Addon[] = [
  {
    code: 'CRITICAL_ILLNESS',
    name: 'Critical Illness',
    price: 2300,
    description: 'Pays a lump sum if a covered member is diagnosed with a listed critical illness.',
  },
  {
    code: 'PERSONAL_ACCIDENT',
    name: 'Personal Accident',
    price: 650,
    description: 'Pays a fixed benefit for accidental death or permanent disability.',
  },
  {
    code: 'OUTPATIENT',
    name: 'Outpatient Cover',
    price: 1400,
    description: 'Covers doctor consultations, tests and medicines that do not need a hospital stay.',
  },
]

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'co-payment', definition: 'The share of every approved claim that you pay yourself, for example 10%.' },
  { term: 'sum insured', definition: 'The most the insurer will pay for all claims in one policy year.' },
  { term: 'pre-existing disease', definition: 'An illness or condition you already had before buying the policy.' },
  { term: 'waiting period', definition: 'Time after the policy starts during which some treatments are not covered yet.' },
  { term: 'restoration', definition: 'Refills your sum insured once it is used up, so later claims in the year are covered.' },
  { term: 'cashless', definition: 'The insurer pays a network hospital directly, so you do not pay the covered bill upfront.' },
  { term: 'reimbursement', definition: 'You pay the hospital first and the insurer pays you back after approving the claim.' },
  { term: 'free-look period', definition: 'The first 30 days after you receive the policy, when you can cancel it for a refund.' },
  { term: 'claim settlement ratio', definition: 'The share of claims an insurer paid out of all claims it decided in a year.' },
  { term: 'room rent limit', definition: 'The highest daily hospital room charge the policy pays for.' },
  { term: 'maternity cover', definition: 'Pays for pregnancy and childbirth costs, usually after a waiting period.' },
  { term: 'cashless hospitals', definition: 'Hospitals in the insurer’s network where you can be treated without paying upfront.' },
  { term: 'nominee', definition: 'The person who receives the policy benefits if the policyholder dies.' },
  { term: 'add-on', definition: 'Extra cover you can buy with the plan for a fixed price, such as critical illness.' },
  { term: 'non-payable items', definition: 'Costs the policy never pays, such as gloves and other consumables.' },
  { term: 'underwriting', definition: 'The insurer’s check of your health answers to decide whether to accept the proposal.' },
  { term: 'KYC', definition: 'Know Your Customer: confirming your identity with documents such as your PAN.' },
  { term: 'premium', definition: 'The price you pay each year to keep the policy active.' },
]

export interface MockUser {
  me: Me
  password: string
  mobile: string
  pan: string | null
}

const SEED_PASSWORD = 'Demo@1234'

/** CONTRACT.md §7 seed logins. */
export const SEED_USERS: MockUser[] = [
  {
    me: {
      id: 1,
      fullName: 'Neha Kulkarni',
      email: 'neha.kulkarni@example.com',
      mobileMasked: '98XXXXXX01',
      role: 'CUSTOMER',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: 'ABCPK****D',
    },
    password: SEED_PASSWORD,
    mobile: '9800000001',
    pan: 'ABCPK1234D',
  },
  {
    me: {
      id: 2,
      fullName: 'Priya Nair',
      email: 'priya.nair@example.com',
      mobileMasked: '98XXXXXX02',
      role: 'CUSTOMER',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: 'ABCPN****E',
    },
    password: SEED_PASSWORD,
    mobile: '9800000002',
    pan: 'ABCPN1234E',
  },
  {
    me: {
      id: 3,
      fullName: 'Sunil Pawar',
      email: 'sunil.pawar@secureshield.example',
      mobileMasked: '98XXXXXX03',
      role: 'CLAIMS_OFFICER',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: null,
      authorityLimit: 100000,
    },
    password: SEED_PASSWORD,
    mobile: '9800000003',
    pan: null,
  },
  {
    me: {
      id: 4,
      fullName: 'Rahul Verma',
      email: 'rahul.verma@secureshield.example',
      mobileMasked: '98XXXXXX04',
      role: 'SENIOR_CLAIMS_MANAGER',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: null,
      authorityLimit: null,
    },
    password: SEED_PASSWORD,
    mobile: '9800000004',
    pan: null,
  },
  {
    me: {
      id: 5,
      fullName: 'Meena Iyer',
      email: 'meena.iyer@secureshield.example',
      mobileMasked: '98XXXXXX05',
      role: 'UNDERWRITER',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: null,
    },
    password: SEED_PASSWORD,
    mobile: '9800000005',
    pan: null,
  },
  {
    me: {
      id: 6,
      fullName: 'SecureShield Admin',
      email: 'admin@secureshield.example',
      mobileMasked: '98XXXXXX06',
      role: 'ADMIN',
      kycStatus: 'VERIFIED',
      mobileVerified: true,
      panMasked: null,
    },
    password: SEED_PASSWORD,
    mobile: '9800000006',
    pan: null,
  },
]

/**
 * Mock-only test hooks (documented in frontend/README.md):
 * - PAN `ZZZZZ9999Z` passes the client regex but the mock "server" rejects it with VALIDATION_FAILED on `pan`.
 * - PAN `ABCDE1234F` is treated as already registered → 409 DUPLICATE_PAN.
 */
export const MOCK_REJECTED_PAN = 'ZZZZZ9999Z'
export const MOCK_TAKEN_PAN = 'ABCDE1234F'

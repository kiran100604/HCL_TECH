import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { useAuth } from '../auth/authState'
import { KycBadge, Loading } from '../components/common'

function Placeholder({ title, phase, children }: { title: string; phase: number; children: ReactNode }) {
  return (
    <div className="narrow">
      <h1>{title}</h1>
      <div className="card placeholder">
        <p>
          <span className="badge badge-neutral">Coming in phase {phase}</span>
        </p>
        <p>{children}</p>
        <p>
          <Link to="/plans">Browse plans</Link> · <Link to="/">Get a quick quote</Link>
        </p>
      </div>
    </div>
  )
}

export const AskPage = () => (
  <Placeholder title="Ask SecureShield" phase={2}>
    Ask questions about policy wording, waiting periods, renewals and claims. Answers come only from approved,
    versioned documents, with sources.
  </Placeholder>
)
export const AdvisorPage = () => (
  <Placeholder title="Plan advisor" phase={3}>
    Describe your family and priorities in plain language and get a ranked shortlist. Premiums come from our pricing
    engine, never from the AI.
  </Placeholder>
)
export const PoliciesPage = () => (
  <Placeholder title="My policies" phase={2}>
    Your policies with their wording version, free-look end date and renewal countdown.
  </Placeholder>
)
export const PolicyDetailPage = () => {
  const { id } = useParams()
  return (
    <Placeholder title={`Policy ${id ?? ''}`} phase={2}>
      Policy details, members, nominee, cancellation with the refund shown before you confirm.
    </Placeholder>
  )
}
export const ClaimsPage = () => (
  <Placeholder title="My claims" phase={2}>
    Raise a claim and follow it from intimation to decision.
  </Placeholder>
)
export const NewClaimPage = () => (
  <Placeholder title="New claim" phase={2}>
    Choose the member, hospital, admission date, cashless or reimbursement, and the estimate.
  </Placeholder>
)
export const ClaimDetailPage = () => {
  const { id } = useParams()
  return (
    <Placeholder title={`Claim ${id ?? ''}`} phase={2}>
      The claim tracker: timeline, documents still due and the eligibility result with its policy clauses.
    </Placeholder>
  )
}
export const BuyPage = () => {
  const { quoteRef } = useParams()
  return (
    <Placeholder title="Proposal" phase={2}>
      Your quote <strong>{quoteRef}</strong> is saved and valid for 7 days. Next: members, health declaration, nominee
      and address, then the underwriting result.
    </Placeholder>
  )
}
export const ProposalResultPage = () => (
  <Placeholder title="Underwriting result" phase={2}>
    Accepted, referred or declined, with the reasons and what happens next.
  </Placeholder>
)
export const PayPage = () => (
  <Placeholder title="Payment" phase={2}>
    Sandbox UPI or card payment. A repeated click or refresh never charges twice.
  </Placeholder>
)
export const StaffClaimsPage = () => (
  <Placeholder title="Claims queue" phase={3}>
    Claims routed to your role, with eligibility reasons and your authority limit.
  </Placeholder>
)
export const StaffClaimDetailPage = () => (
  <Placeholder title="Claim review" phase={3}>
    Eligibility reasons with clauses, documents, and approve or reject within your authority.
  </Placeholder>
)
export const StaffAgentsPage = () => (
  <Placeholder title="Agent actions" phase={4}>
    Agent proposals waiting for a person to decide, and actions blocked by guardrails.
  </Placeholder>
)
export const AdminMetricsPage = () => (
  <Placeholder title="Evidence dashboard" phase={3}>
    AI quality, fallbacks, latency, and business counters from the live system.
  </Placeholder>
)
export const DemoPage = () => (
  <Placeholder title="Demo helper" phase={3}>
    Seed logins and one-click links to the key demo scenarios.
  </Placeholder>
)

export function NoAccessPage() {
  return (
    <div className="narrow">
      <h1>No access</h1>
      <p>Your account does not have access to this page.</p>
      <Link to="/">Go to the home page</Link>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="narrow">
      <h1>Not found</h1>
      <p>We couldn’t find that page.</p>
      <Link to="/">Go to the home page</Link>
    </div>
  )
}

export function AccountPage() {
  const { token, me, loadingMe } = useAuth()
  if (!token)
    return (
      <div className="narrow">
        <h1>Your account</h1>
        <p>
          <Link to="/login?next=/account">Sign in</Link> to see your account.
        </p>
      </div>
    )
  if (loadingMe || !me) return <Loading />
  return (
    <div className="narrow">
      <h1>Your account</h1>
      <div className="card">
        <dl className="kv">
          <div>
            <dt>Name</dt>
            <dd>{me.fullName}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{me.email}</dd>
          </div>
          <div>
            <dt>Mobile</dt>
            <dd>
              {me.mobileMasked} {me.mobileVerified ? '(verified)' : <Link to="/register/verify">Verify now</Link>}
            </dd>
          </div>
          <div>
            <dt>PAN</dt>
            <dd>{me.panMasked ?? '—'}</dd>
          </div>
          <div>
            <dt>KYC</dt>
            <dd>
              <KycBadge status={me.kycStatus} />
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { cancelPolicy, getCancelPreview, getPolicies, getPolicy } from '../api/endpoints'
import type { PolicySummary } from '../api/types'
import { useAuth } from '../auth/authState'
import { ErrorPanel, Loading } from '../components/common'
import { formatDate, formatINR, formatLakh } from '../lib/format'
import { CUSTOMER, label } from './labels'
import { Gate, Status } from './shared'

export const PoliciesPage = () => (
  <Gate roles={CUSTOMER}>
    <Policies />
  </Gate>
)

function Facts({ p }: { p: PolicySummary }) {
  return (
    <dl className="kv">
      <div><dt>Policy number</dt><dd>{p.policyNo}</dd></div>
      <div><dt>Cover</dt><dd>{formatLakh(p.sumInsured)}</dd></div>
      <div><dt>Premium paid</dt><dd>{formatINR(p.premiumPaid)}</dd></div>
      <div><dt>Period</dt><dd>{formatDate(p.startDate)} to {formatDate(p.endDate)}</dd></div>
      <div><dt>Wording version</dt><dd>{p.wordingVersion}</dd></div>
      <div><dt>Free-look ends</dt><dd>{formatDate(p.freeLookEnd)}</dd></div>
      <div><dt>Renewal in</dt><dd>{p.renewalInDays} days</dd></div>
      <div><dt>Members</dt><dd>{p.members.map((m) => `${m.name} (${label(m.relationship)})`).join(', ')}</dd></div>
    </dl>
  )
}

function Policies() {
  const { me } = useAuth()
  const policies = useQuery({ queryKey: ['policies', me?.id], queryFn: getPolicies })
  if (policies.isPending) return <Loading />
  if (policies.isError) return <ErrorPanel error={policies.error} />
  return (
    <div className="page-narrow stack">
      <h1>My policies</h1>
      {policies.data.length === 0 && (
        <div className="empty">
          You have no policies yet. <Link to="/">Get a quote</Link>
        </div>
      )}
      {policies.data.map((p) => (
        <article className="card" key={p.id}>
          <div className="row-between">
            <h2>{p.planName}</h2>
            <Status value={p.displayStatus ?? p.status} />
          </div>
          <Facts p={p} />
          <div className="row-actions">
            <Link className="btn btn-secondary" to={`/policies/${p.id}`}>Details</Link>
            {p.status === 'ACTIVE' && (
              <Link className="btn btn-primary" to={`/claims/new?policy=${p.id}`}>Raise a claim</Link>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}

export const PolicyDetailPage = () => (
  <Gate roles={CUSTOMER}>
    <Detail />
  </Gate>
)

function Detail() {
  const id = Number(useParams().id)
  const { me } = useAuth()
  const client = useQueryClient()
  const [asking, setAsking] = useState(false)
  const policy = useQuery({ queryKey: ['policy', me?.id, id], queryFn: () => getPolicy(id) })
  const preview = useQuery({ queryKey: ['cancel-preview', me?.id, id], queryFn: () => getCancelPreview(id), enabled: asking })
  const cancel = useMutation({
    mutationFn: () => cancelPolicy(id),
    onSuccess: async () => {
      setAsking(false)
      await client.invalidateQueries()
    },
  })
  if (policy.isPending) return <Loading />
  if (policy.isError) return <ErrorPanel error={policy.error} />
  const p = policy.data
  return (
    <div className="page-narrow stack">
      <div className="row-between">
        <h1>{p.planName}</h1>
        <Status value={p.displayStatus ?? p.status} />
      </div>
      <div className="card">
        <Facts p={p} />
        {p.nominee && <p>Nominee: {p.nominee.name} ({p.nominee.relationship}), {p.nominee.sharePct}%</p>}
      </div>
      {p.status === 'ACTIVE' && (
        <section className="stack" aria-label="Health cards">
          <h2>Health cards</h2>
          <div className="health-cards">
            {p.members.map((m) => (
              <div className="health-card" key={m.memberId}>
                <p className="health-card-brand">SecureShield · {p.planName}</p>
                <p><strong>{m.name}</strong> ({label(m.relationship)})</p>
                <p>Policy {p.policyNo}</p>
                <p>Cover {formatLakh(p.sumInsured)} · valid till {formatDate(p.endDate)}</p>
                <p className="field-hint">Synthetic demo card</p>
              </div>
            ))}
          </div>
        </section>
      )}
      <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
        Print or save as PDF
      </button>
      <p className="no-print">
        <Link to={`/ask?policy=${p.id}`}>Ask a question about this policy’s wording</Link>
      </p>
      {cancel.data && <p className="alert alert-warn">Policy cancelled. Refund: {formatINR(cancel.data.refund)}.</p>}
      {p.status === 'ACTIVE' && !asking && (
        <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}>Cancel policy</button>
      )}
      {asking && preview.isPending && <Loading />}
      {asking && preview.isError && <ErrorPanel error={preview.error} />}
      {asking && preview.data && (
        <div className="card">
          <h2>Before you cancel</h2>
          {preview.data.eligible && <p><strong>You would get back {formatINR(preview.data.refund ?? 0)}.</strong></p>}
          <p>{preview.data.reason}</p>
          {cancel.isError && <ErrorPanel error={cancel.error} />}
          <div className="row-actions">
            {preview.data.eligible && (
              <button type="button" className="btn btn-primary" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                Confirm cancellation
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => setAsking(false)}>Keep the policy</button>
          </div>
        </div>
      )}
    </div>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { downloadFile } from '../api/client'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  createClaim, decideClaim, getClaim, getClaims, getPolicies, getStaffClaims, uploadClaimDocument,
} from '../api/endpoints'
import type { Claim, ClaimMode, PolicySummary, StaffQueue } from '../api/types'
import { useAuth } from '../auth/authState'
import { ErrorPanel, Loading } from '../components/common'
import { TextField } from '../components/Field'
import { formatDate, formatINR } from '../lib/format'
import { CLAIM_STAFF, CUSTOMER, label } from './labels'
import { Gate, Status } from './shared'

function ClaimList({ claims, base }: { claims: Claim[]; base: string }) {
  if (!claims.length) return <div className="empty">No claims here.</div>
  return (
    <ul className="plain-list">
      {claims.map((c) => (
        <li className="card" key={c.id}>
          <div className="row-between">
            <h2>{c.claimNo}</h2>
            <Status value={c.status} />
          </div>
          <p>
            {c.memberName} · {c.hospital} · {formatDate(c.admissionDate)} · estimate {formatINR(c.estimate)}
          </p>
          <Link to={`${base}/${c.id}`}>Open claim</Link>
        </li>
      ))}
    </ul>
  )
}

export const ClaimsPage = () => (
  <Gate roles={CUSTOMER}>
    <MyClaims />
  </Gate>
)

function MyClaims() {
  const { me } = useAuth()
  const claims = useQuery({ queryKey: ['claims', me?.id], queryFn: getClaims })
  if (claims.isPending) return <Loading />
  if (claims.isError) return <ErrorPanel error={claims.error} />
  return (
    <div className="page-narrow stack">
      <div className="row-between">
        <h1>My claims</h1>
        <Link className="btn btn-primary" to="/claims/new">Raise a claim</Link>
      </div>
      <ClaimList claims={claims.data} base="/claims" />
    </div>
  )
}

export const NewClaimPage = () => (
  <Gate roles={CUSTOMER}>
    <NewClaim />
  </Gate>
)

function NewClaim() {
  const { me } = useAuth()
  const policies = useQuery({ queryKey: ['policies', me?.id], queryFn: getPolicies })
  if (policies.isPending) return <Loading />
  if (policies.isError) return <ErrorPanel error={policies.error} />
  const active = policies.data.filter((p) => p.status === 'ACTIVE')
  if (!active.length) return <div className="empty">You need an active policy to raise a claim.</div>
  return <ClaimForm policies={active} />
}

const DECLARED = ['HYPERTENSION', 'DIABETES', 'ASTHMA', 'THYROID', 'HEART_DISEASE', 'KIDNEY_DISEASE', 'CANCER', 'HIV', 'OTHER']

function ClaimForm({ policies }: { policies: PolicySummary[] }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const first = policies.find((p) => p.id === Number(params.get('policy'))) ?? policies[0]!
  const [policyId, setPolicyId] = useState(first.id)
  const policy = policies.find((p) => p.id === policyId) ?? first
  const [memberId, setMemberId] = useState(
    first.members.find((m) => m.memberId === Number(params.get('member')))?.memberId ?? first.members[0]?.memberId ?? 0,
  )
  const [hospital, setHospital] = useState('')
  const [admissionDate, setAdmissionDate] = useState(params.get('date') ?? '2026-11-23')
  const [mode, setMode] = useState<ClaimMode>(params.get('mode') === 'REIMBURSEMENT' ? 'REIMBURSEMENT' : 'CASHLESS')
  const [estimate, setEstimate] = useState(params.get('estimate') ?? '')
  const [consumables, setConsumables] = useState(params.get('consumables') ?? '')
  const [condition, setCondition] = useState(() => {
    const c = params.get('condition') ?? ''
    return DECLARED.includes(c) ? c : ''
  })
  const [accident, setAccident] = useState(params.get('condition') === 'ACCIDENT')

  const create = useMutation({
    mutationFn: () =>
      createClaim({
        policyId,
        memberId,
        hospital,
        admissionDate,
        mode,
        estimate: Number(estimate),
        accident,
        condition: condition || undefined,
        nonPayableItems: consumables ? [{ category: 'CONSUMABLES', amount: Number(consumables) }] : [],
      }),
    onSuccess: async (claim) => {
      await client.invalidateQueries({ queryKey: ['claims'] })
      navigate(`/claims/${claim.id}`)
    },
  })
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    create.mutate()
  }
  return (
    <form className="page-narrow stack" onSubmit={onSubmit}>
      <h1>Raise a claim</h1>
      <div className="card">
        <div className="field">
          <label htmlFor="policy">Policy</label>
          <select
            id="policy"
            value={policyId}
            onChange={(e) => {
              const next = policies.find((p) => p.id === Number(e.target.value))!
              setPolicyId(next.id)
              setMemberId(next.members[0]?.memberId ?? 0)
            }}
          >
            {policies.map((p) => (
              <option key={p.id} value={p.id}>{p.planName} · {p.policyNo}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="member">Patient</label>
          <select id="member" value={memberId} onChange={(e) => setMemberId(Number(e.target.value))}>
            {policy.members.map((m) => (
              <option key={m.memberId} value={m.memberId}>{m.name}</option>
            ))}
          </select>
        </div>
        <TextField label="Hospital" required value={hospital} onChange={setHospital} />
        <div className="grid-2">
          <TextField label="Admission date" type="date" required value={admissionDate} onChange={setAdmissionDate} />
          <div className="field">
            <label htmlFor="mode">Claim type</label>
            <select id="mode" value={mode} onChange={(e) => setMode(e.target.value as ClaimMode)}>
              <option value="CASHLESS">Cashless</option>
              <option value="REIMBURSEMENT">Reimbursement</option>
            </select>
          </div>
          <TextField label="Estimated cost (₹)" type="number" min={1} required value={estimate} onChange={setEstimate} />
          <TextField label="Of which consumables (₹)" type="number" min={0} value={consumables} onChange={setConsumables} />
        </div>
        <div className="field">
          <label htmlFor="condition">Is this for a condition declared at purchase?</label>
          <select id="condition" value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option value="">No</option>
            {DECLARED.map((c) => (
              <option key={c} value={c}>{c === 'OTHER' ? 'Yes: other declared condition' : `Yes: ${label(c)}`}</option>
            ))}
          </select>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={accident} onChange={(e) => setAccident(e.target.checked)} />
          This was an accident
        </label>
        {create.isError && <ErrorPanel error={create.error} />}
        <button className="btn btn-primary btn-block" disabled={create.isPending}>Submit claim</button>
      </div>
    </form>
  )
}

function Eligibility({ claim }: { claim: Claim }) {
  const e = claim.eligibility
  if (!e) return null
  return (
    <div className="card">
      <h2>Eligibility check</h2>
      <p>
        <strong>
          {e.eligible ? `Estimated payable: ${formatINR(e.payableAmount ?? 0)}` : 'Not payable under the policy rules'}
        </strong>
      </p>
      <ul>
        {e.reasons.map((r) => (
          <li key={r.code + r.message}>
            {r.message}
            {r.section && <span className="field-hint">Wording {r.version}, {r.section}</span>}
          </li>
        ))}
      </ul>
      <p className="field-hint">
        This is a rules check, not a decision. A {claim.routedTo ? label(claim.routedTo).toLowerCase() : 'claims officer'}{' '}
        decides.
      </p>
    </div>
  )
}

function ClaimView({ claim }: { claim: Claim }) {
  return (
    <>
      <div className="row-between">
        <h1>{claim.claimNo}</h1>
        <Status value={claim.status} />
      </div>
      <div className="card">
        <dl className="kv">
          <div><dt>Policy</dt><dd>{claim.planName} · {claim.policyNo}</dd></div>
          <div><dt>Patient</dt><dd>{claim.memberName}</dd></div>
          <div><dt>Hospital</dt><dd>{claim.hospital}</dd></div>
          <div><dt>Admission</dt><dd>{formatDate(claim.admissionDate)}</dd></div>
          <div><dt>Type</dt><dd>{label(claim.mode)}</dd></div>
          <div><dt>Estimate</dt><dd>{formatINR(claim.estimate)}</dd></div>
          {claim.decidedBy && <div><dt>Decided by</dt><dd>{claim.decidedBy}: {claim.decisionNote}</dd></div>}
        </dl>
      </div>
      <Eligibility claim={claim} />
      <div className="card">
        <h2>Tracker</h2>
        <ul className="plain-list">
          {claim.events.map((ev, i) => (
            <li key={`${ev.at}-${i}`}>✓ <strong>{formatDate(ev.at)}</strong> · {ev.label}</li>
          ))}
        </ul>
      </div>
    </>
  )
}

export const ClaimDetailPage = () => (
  <Gate roles={CUSTOMER}>
    <CustomerClaim />
  </Gate>
)

function CustomerClaim() {
  const id = Number(useParams().id)
  const { me } = useAuth()
  const client = useQueryClient()
  const claim = useQuery({ queryKey: ['claim', me?.id, id], queryFn: () => getClaim(id) })
  const upload = useMutation({
    mutationFn: ({ type, file }: { type: string; file: File }) => uploadClaimDocument(id, type, file),
    onSuccess: (data) => client.setQueryData(['claim', me?.id, id], data),
  })
  if (claim.isPending) return <Loading />
  if (claim.isError) return <ErrorPanel error={claim.error} />
  return (
    <div className="page-narrow stack">
      <ClaimView claim={claim.data} />
      <div className="card">
        <h2>Documents</h2>
        {upload.isError && <ErrorPanel error={upload.error} />}
        <ul className="plain-list">
          {claim.data.documents.map((d) => (
            <li className="row-between" key={d.id}>
              <span>{label(d.type)} <Status value={d.status} /></span>
              {d.status !== 'RECEIVED' && (
                <span className="row-actions">
                  <input
                    type="file"
                    aria-label={`Upload ${label(d.type)}`}
                    accept=".pdf,.jpg,.jpeg,.png,.txt"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) upload.mutate({ type: d.type, file })
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={upload.isPending}
                    onClick={() =>
                      upload.mutate({ type: d.type, file: new File(['Synthetic demo document'], 'sample.txt', { type: 'text/plain' }) })
                    }
                  >
                    Use sample file
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export const StaffClaimsPage = () => (
  <Gate roles={CLAIM_STAFF}>
    <Queue />
  </Gate>
)

function Queue() {
  const { me } = useAuth()
  const [queue, setQueue] = useState<StaffQueue>('mine')
  const claims = useQuery({ queryKey: ['staff-claims', me?.id, queue], queryFn: () => getStaffClaims(queue) })
  return (
    <div className="page-narrow stack">
      <h1>Claims queue</h1>
      <p>
        {me?.fullName} · authority {me?.authorityLimit ? `up to ${formatINR(me.authorityLimit)}` : 'above any amount'}
      </p>
      <div className="field">
        <label htmlFor="queue">Show</label>
        <select id="queue" value={queue} onChange={(e) => setQueue(e.target.value as StaffQueue)}>
          <option value="mine">Waiting for my role</option>
          <option value="all">All claims</option>
        </select>
      </div>
      {claims.isPending && <Loading />}
      {claims.isError && <ErrorPanel error={claims.error} />}
      {claims.data && <ClaimList claims={claims.data} base="/staff/claims" />}
    </div>
  )
}

export const StaffClaimDetailPage = () => (
  <Gate roles={CLAIM_STAFF}>
    <Review />
  </Gate>
)

function Review() {
  const id = Number(useParams().id)
  const { me } = useAuth()
  const client = useQueryClient()
  const [note, setNote] = useState('')
  const claim = useQuery({ queryKey: ['claim', me?.id, id], queryFn: () => getClaim(id) })
  const decide = useMutation({
    mutationFn: (decision: 'APPROVE' | 'REJECT') => decideClaim(id, { decision, note }),
    onSuccess: async (data) => {
      client.setQueryData(['claim', me?.id, id], data)
      await client.invalidateQueries({ queryKey: ['staff-claims'] })
    },
  })
  if (claim.isPending) return <Loading />
  if (claim.isError) return <ErrorPanel error={claim.error} />
  return (
    <div className="page-narrow stack">
      <ClaimView claim={claim.data} />
      <div className="card">
        <h2>Documents</h2>
        <ul className="plain-list">
          {claim.data.documents.map((d) => (
            <li className="row-between" key={d.id}>
              <span>{label(d.type)} <Status value={d.status} /></span>
              {d.hasFile && (
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() =>
                    downloadFile(`/api/staff/claims/${id}/documents/${d.id}`, `${claim.data.claimNo}-${d.type}`).catch(() =>
                      window.alert('Could not download this document.'),
                    )
                  }
                >
                  Download
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
      {!claim.data.decision && (
        <div className="card">
          <h2>Your decision</h2>
          <TextField label="Note (required)" value={note} onChange={setNote} />
          {decide.isError && <ErrorPanel error={decide.error} />}
          <div className="row-actions">
            <button type="button" className="btn btn-primary" disabled={note.trim().length < 3 || decide.isPending} onClick={() => decide.mutate('APPROVE')}>
              Approve
            </button>
            <button type="button" className="btn btn-secondary" disabled={note.trim().length < 3 || decide.isPending} onClick={() => decide.mutate('REJECT')}>
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

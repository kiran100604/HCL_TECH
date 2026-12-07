import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { isApiError } from '../api/client'
import { createPayment, createProposal, getProposal, submitProposal, updateProposal } from '../api/endpoints'
import type { Condition, PaymentMethod, Proposal, ProposalMember } from '../api/types'
import { ErrorPanel, Loading } from '../components/common'
import { Progress } from '../components/Progress'
import { FormError, TextField } from '../components/Field'
import { formatINR, formatLakh } from '../lib/format'
import { CUSTOMER, label } from './labels'
import { Gate, Status } from './shared'

const CONDITIONS: Condition[] = [
  'HYPERTENSION', 'DIABETES', 'ASTHMA', 'THYROID', 'HEART_DISEASE', 'KIDNEY_DISEASE', 'CANCER', 'HIV', 'OTHER',
]
const SAMPLE_NAMES: Record<string, string> = {
  SELF: 'Neha Sample', SPOUSE: 'Aditya Sample', SON: 'Aarav Sample', DAUGHTER: 'Anya Sample',
  FATHER: 'Ramesh Sample', MOTHER: 'Sunita Sample',
}

export const BuyPage = () => (
  <Gate roles={CUSTOMER}>
    <Buy />
  </Gate>
)

function Buy() {
  const { quoteRef = '' } = useParams()
  // Creating a proposal for the same quote returns the saved one, so this is safe to repeat.
  const proposal = useQuery({
    queryKey: ['proposal-for', quoteRef],
    queryFn: () => createProposal({ quoteRef }),
    staleTime: Infinity,
    gcTime: 0,
  })
  return (
    <>
      <p className="page-narrow field-hint">
        Quote reference <strong>{quoteRef}</strong>, valid for 7 days
      </p>
      {proposal.isPending && <Loading label="Preparing your proposal…" />}
      {proposal.isError && <ErrorPanel error={proposal.error} />}
      {proposal.data && <ProposalForm proposal={proposal.data} />}
    </>
  )
}

function blankMembers(p: Proposal): ProposalMember[] {
  if (p.members.length) return p.members
  return (p.quoteMembers ?? [{ relationship: 'SELF', age: 30 }]).map((m) => ({
    name: '', dob: '', relationship: m.relationship, hasCondition: false, condition: null,
    conditionOther: null, sinceYear: null,
  }))
}

function ProposalForm({ proposal }: { proposal: Proposal }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const [members, setMembers] = useState(() => blankMembers(proposal))
  const [nominee, setNominee] = useState({ name: proposal.nominee?.name ?? '', relationship: proposal.nominee?.relationship ?? '' })
  const [address, setAddress] = useState(proposal.address ?? { line1: '', city: '', pinCode: '' })
  const [sharePct, setSharePct] = useState('100')
  const [accepted, setAccepted] = useState(false)
  const [readWording, setReadWording] = useState(false)

  const change = (i: number, patch: Partial<ProposalMember>) =>
    setMembers((all) => all.map((m, j) => (j === i ? { ...m, ...patch } : m)))

  const fillSample = () => {
    setMembers((all) =>
      all.map((m, i) => ({
        ...m,
        name: SAMPLE_NAMES[m.relationship] ?? 'Sample Person',
        // Business date is 25 Nov 2026, so a March birthday gives exactly the quoted age.
        dob: `${2026 - (proposal.quoteMembers?.[i]?.age ?? 30)}-03-14`,
      })),
    )
    setNominee({ name: 'Aditya Sample', relationship: 'Spouse' })
    setAddress({ line1: '12 Sample Street', city: 'Pune', pinCode: '411013' })
  }

  const submit = useMutation({
    mutationFn: async () => {
      await updateProposal(proposal.id, { members, nominee: { ...nominee, dob: null as unknown as string, sharePct: Number(sharePct) }, address })
      return submitProposal(proposal.id)
    },
    onSuccess: (result) => {
      client.setQueryData(['proposal', result.id], result)
      navigate(`/proposals/${result.id}/result`)
    },
  })
  const errors = isApiError(submit.error) ? submit.error.fieldMap() : {}

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit.mutate()
  }

  return (
    <form className="page-narrow stack" onSubmit={onSubmit}>
      <Progress step={3} />
      <div className="row-between">
        <div>
          <h1>Your proposal</h1>
          <p>
            {proposal.planName} · {formatLakh(proposal.sumInsured ?? 0)} · {formatINR(proposal.amountDue ?? 0)} a year
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-small" onClick={fillSample}>
          Fill with synthetic demo data
        </button>
      </div>

      {members.map((m, i) => (
        <fieldset className="card" key={`${m.relationship}-${i}`}>
          <legend>
            {label(m.relationship)} (quoted age {proposal.quoteMembers?.[i]?.age})
          </legend>
          <div className="grid-2">
            <TextField label="Full name" value={m.name} required onChange={(name) => change(i, { name })} error={errors[`members.${i}.name`]} />
            <TextField label="Date of birth" type="date" value={m.dob} required onChange={(dob) => change(i, { dob })} error={errors[`members.${i}.dob`]} />
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={m.hasCondition}
              onChange={(e) => change(i, { hasCondition: e.target.checked, condition: e.target.checked ? 'HYPERTENSION' : null })}
            />
            Has an existing medical condition
          </label>
          {m.hasCondition && (
            <div className="grid-2">
              <div className="field">
                <label htmlFor={`condition-${i}`}>Condition</label>
                <select id={`condition-${i}`} value={m.condition ?? ''} onChange={(e) => change(i, { condition: e.target.value as Condition })}>
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {label(c)}
                    </option>
                  ))}
                </select>
              </div>
              <TextField label="Since (year)" type="number" value={m.sinceYear?.toString() ?? ''} onChange={(v) => change(i, { sinceYear: v ? Number(v) : null })} />
            </div>
          )}
        </fieldset>
      ))}

      <fieldset className="card">
        <legend>Nominee and address</legend>
        <div className="grid-2">
          <TextField label="Nominee name" required value={nominee.name} onChange={(name) => setNominee({ ...nominee, name })} />
          <TextField label="Nominee relationship" required value={nominee.relationship} onChange={(relationship) => setNominee({ ...nominee, relationship })} />
        </div>
        <TextField label="Nominee share (%)" type="number" required value={sharePct} onChange={setSharePct} error={errors['nominee.sharePct']} />
        <TextField label="Address" required value={address.line1} onChange={(line1) => setAddress({ ...address, line1 })} />
        <div className="grid-2">
          <TextField label="City" required value={address.city} onChange={(city) => setAddress({ ...address, city })} />
          <TextField label="PIN code" required inputMode="numeric" value={address.pinCode} onChange={(pinCode) => setAddress({ ...address, pinCode })} error={errors['address.pinCode']} />
        </div>
      </fieldset>

      <label className="checkbox">
        <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
        I confirm the health details are true. Wrong or missing details can affect a claim.
      </label>
      <label className="checkbox">
        <input type="checkbox" required checked={readWording} onChange={(e) => setReadWording(e.target.checked)} />
        I have read the policy wording, including the exclusions and waiting periods.
      </label>
      {submit.isError && <FormError message={isApiError(submit.error) ? submit.error.message : 'Something went wrong.'} />}
      <button className="btn btn-primary" disabled={submit.isPending || !accepted || !readWording}>
        {submit.isPending ? 'Checking…' : 'Submit for underwriting'}
      </button>
    </form>
  )
}

export const ProposalResultPage = () => (
  <Gate roles={CUSTOMER}>
    <Result />
  </Gate>
)

function Result() {
  const id = Number(useParams().id)
  const proposal = useQuery({ queryKey: ['proposal', id], queryFn: () => getProposal(id) })
  if (proposal.isPending) return <Loading />
  if (proposal.isError) return <ErrorPanel error={proposal.error} />
  const p = proposal.data
  return (
    <div className="page-narrow stack">
      <Progress step={3} />
      <h1>Underwriting result</h1>
      <div className="card">
        <p>
          <Status value={p.status} />
        </p>
        <ul>
          {p.reasons.map((r) => (
            <li key={r.code + r.message}>{r.message}</li>
          ))}
        </ul>
        {p.nextStep && <p>{p.nextStep}</p>}
        {p.status === 'ACCEPTED' ? (
          <Link className="btn btn-primary" to={`/pay/${p.id}`}>
            Pay {formatINR(p.amountDue ?? 0)}
          </Link>
        ) : (
          <p>This proposal can’t be paid online.</p>
        )}
      </div>
      <Link to={`/buy/${p.quoteRef}`}>Change the details</Link>
    </div>
  )
}

export const PayPage = () => (
  <Gate roles={CUSTOMER}>
    <Pay />
  </Gate>
)

/** One key per payment attempt, kept across double clicks and refreshes. A new one only after a failure. */
function paymentKey(proposalId: number): string {
  const slot = `pay-key-${proposalId}`
  let key = sessionStorage.getItem(slot)
  if (!key) {
    key = crypto.randomUUID()
    sessionStorage.setItem(slot, key)
  }
  return key
}

function Pay() {
  const proposalId = Number(useParams().proposalId)
  const client = useQueryClient()
  const proposal = useQuery({ queryKey: ['proposal', proposalId], queryFn: () => getProposal(proposalId) })
  const [method, setMethod] = useState<PaymentMethod>('UPI')
  const [upiId, setUpiId] = useState('success@okbank')
  const [cardNumber, setCardNumber] = useState('4111111111111111')
  const [bankCode, setBankCode] = useState('DEMOBANK')

  const pay = useMutation({
    mutationFn: () =>
      createPayment(
        {
          proposalId,
          method,
          ...(method === 'UPI' ? { upiId } : method === 'CARD' ? { cardNumber } : { bankCode }),
        },
        paymentKey(proposalId),
      ),
    onSuccess: (payment) => {
      if (payment.status === 'FAILED') sessionStorage.removeItem(`pay-key-${proposalId}`)
      void client.invalidateQueries({ queryKey: ['policies'] })
    },
  })

  if (proposal.isPending) return <Loading />
  if (proposal.isError) return <ErrorPanel error={proposal.error} />
  const result = pay.data

  if (result?.status === 'SUCCESS' && result.policy)
    return (
      <div className="page-narrow stack">
        <h1>Payment successful</h1>
        <div className="card">
          <p>
            {formatINR(result.amount)} paid. Policy <strong>{result.policy.policyNo}</strong> is issued.
          </p>
          <Link className="btn btn-primary" to={`/policies/${result.policy.policyId}`}>
            View your policy
          </Link>
        </div>
      </div>
    )

  return (
    <div className="page-narrow stack">
      <Progress step={4} />
      <h1>Pay {formatINR(proposal.data.amountDue ?? 0)}</h1>
      <p>Sandbox payment: no real money. To see a failure use UPI fail@okbank or card 4000000000000002.</p>
      <div className="card">
        <div className="field">
          <label htmlFor="method">Method</label>
          <select id="method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="NETBANKING">Net banking</option>
          </select>
        </div>
        {method === 'UPI' && <TextField label="UPI ID" value={upiId} onChange={setUpiId} />}
        {method === 'CARD' && <TextField label="Test card number" value={cardNumber} onChange={setCardNumber} inputMode="numeric" />}
        {method === 'NETBANKING' && <TextField label="Bank code (FAILBANK fails)" value={bankCode} onChange={setBankCode} />}
        {result?.status === 'FAILED' && (
          <FormError message={`${result.failureReason ?? 'Payment failed.'} No policy was issued. You can try again.`} />
        )}
        {pay.isError && <ErrorPanel error={pay.error} />}
        <button type="button" className="btn btn-primary btn-block" disabled={pay.isPending} onClick={() => pay.mutate()}>
          {pay.isPending ? 'Processing…' : 'Pay now'}
        </button>
      </div>
    </div>
  )
}

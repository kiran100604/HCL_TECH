import { useMutation, useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { getPlans, getPolicies, qs } from '../api/endpoints'
import { getClaimGuide, type Guide, type GuideRequest } from '../api/guide'
import type { PolicySummary } from '../api/types'
import { useAuth } from '../auth/authState'
import { ErrorPanel, Loading } from '../components/common'
import { BUSINESS_DATE } from '../lib/businessDate'
import { COVER_OPTIONS } from '../lib/cover'
import { formatDate, formatINR, formatLakh } from '../lib/format'

const CONDITIONS = [
  ['ACCIDENT', 'Accident or injury'],
  ['FEVER_INFECTION', 'Fever or infection (dengue, malaria…)'],
  ['SURGERY', 'Surgery'],
  ['DIABETES', 'Diabetes'],
  ['HYPERTENSION', 'High blood pressure'],
  ['HEART_DISEASE', 'Heart disease'],
  ['ASTHMA', 'Asthma'],
  ['THYROID', 'Thyroid'],
  ['KIDNEY_DISEASE', 'Kidney disease'],
  ['CANCER', 'Cancer'],
  ['HIV', 'HIV'],
  ['MATERNITY', 'Pregnancy or childbirth'],
  ['OTHER', 'Something else'],
] as const
// Conditions someone can declare when buying.
const DECLARABLE = ['DIABETES', 'HYPERTENSION', 'HEART_DISEASE', 'ASTHMA', 'THYROID', 'KIDNEY_DISEASE', 'CANCER', 'HIV', 'OTHER']

export function ClaimHelpPage() {
  const { token, me } = useAuth()
  const isCustomer = !!token && me?.role === 'CUSTOMER'
  const policies = useQuery({ queryKey: ['policies', me?.id], queryFn: getPolicies, enabled: isCustomer })
  if (token && (!me || (isCustomer && policies.isPending))) return <Loading />
  const active = (policies.data ?? []).filter((p) => p.status === 'ACTIVE')
  return <ClaimHelp key={active.length} policies={active} />
}

function ClaimHelp({ policies }: { policies: PolicySummary[] }) {
  const { token } = useAuth()
  const own = policies.length > 0
  const plans = useQuery({ queryKey: ['plans', 'catalogue'], queryFn: () => getPlans(), enabled: !own })
  const [policyId, setPolicyId] = useState(policies[0]?.id)
  const policy = policies.find((p) => p.id === policyId)
  const [memberId, setMemberId] = useState(policies[0]?.members[0]?.memberId)
  const [planCode, setPlanCode] = useState('BG-FS')
  const [sumInsured, setSumInsured] = useState(1000000)
  const [boughtOn, setBoughtOn] = useState(BUSINESS_DATE)
  const [declared, setDeclared] = useState(false)
  const [condition, setCondition] = useState('')
  const [admissionDate, setAdmissionDate] = useState(BUSINESS_DATE)
  const [mode, setMode] = useState<GuideRequest['mode']>('CASHLESS')
  const [bill, setBill] = useState('')
  const [consumables, setConsumables] = useState('')
  const guide = useMutation({ mutationFn: getClaimGuide })

  function submit(e: FormEvent) {
    e.preventDefault()
    const common = { condition, admissionDate, mode, bill: Number(bill), consumables: Number(consumables || 0) }
    guide.mutate(own ? { ...common, policyId, memberId } : { ...common, planCode, sumInsured, boughtOn, declared })
  }

  const startHref =
    '/claims/new' +
    qs({ policy: policyId, member: memberId, date: admissionDate, mode, estimate: bill, consumables, condition })

  return (
    <div className="claim-check">
      <h1>Make a claim: start here</h1>
      <p className="lead">
        Tell us what happened. You’ll see what is covered, the rules that apply to you and exactly what to do next.
      </p>
      {!own && (
        <p className="alert alert-warn">
          {token ? (
            'You have no active policy, so this checks a plan instead.'
          ) : (
            <>
              <Link to="/login?next=/claim">Sign in</Link> to check against your own policy. Or check any plan below.
            </>
          )}
        </p>
      )}

      {/* Changing any answer clears the previous verdict. */}
      <form className="card" onSubmit={submit} onChange={() => guide.reset()}>
        {own ? (
          <div className="grid-2">
            <div className="field">
              <label htmlFor="ch-policy">Your policy</label>
              <select
                id="ch-policy"
                value={policyId}
                onChange={(e) => {
                  const next = policies.find((p) => p.id === Number(e.target.value))!
                  setPolicyId(next.id)
                  setMemberId(next.members[0]?.memberId)
                }}
              >
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.planName} · {p.policyNo}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ch-member">Who is the patient?</label>
              <select id="ch-member" value={memberId} onChange={(e) => setMemberId(Number(e.target.value))}>
                {policy?.members.map((m) => (
                  <option key={m.memberId} value={m.memberId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="grid-2">
            <div className="field">
              <label htmlFor="ch-plan">Plan</label>
              <select id="ch-plan" value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
                {plans.data?.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ch-cover">Cover amount</label>
              <select id="ch-cover" value={sumInsured} onChange={(e) => setSumInsured(Number(e.target.value))}>
                {COVER_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {formatLakh(c)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ch-bought">Policy start date</label>
              <input id="ch-bought" type="date" required value={boughtOn} onChange={(e) => setBoughtOn(e.target.value)} />
            </div>
          </div>
        )}

        <div className="grid-2">
          <div className="field">
            <label htmlFor="ch-condition">What happened?</label>
            <select id="ch-condition" required value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">Choose…</option>
              {CONDITIONS.map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ch-date">Admission date</label>
            <input id="ch-date" type="date" required value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ch-mode">How will you pay the hospital?</label>
            <select id="ch-mode" value={mode} onChange={(e) => setMode(e.target.value as GuideRequest['mode'])}>
              <option value="CASHLESS">Cashless (insurer pays the hospital)</option>
              <option value="REIMBURSEMENT">Reimbursement (I pay, then claim)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ch-bill">Expected bill (₹)</label>
            <input id="ch-bill" type="number" min={1} required value={bill} onChange={(e) => setBill(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ch-consumables">Consumables in the bill (₹, if known)</label>
            <input id="ch-consumables" type="number" min={0} value={consumables} onChange={(e) => setConsumables(e.target.value)} />
          </div>
        </div>
        {!own && DECLARABLE.includes(condition) && (
          <label className="checkbox">
            <input type="checkbox" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
            I declared this condition when buying
          </label>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={guide.isPending}>
          {guide.isPending ? 'Checking…' : 'Check my claim'}
        </button>
      </form>

      {guide.isError && <ErrorPanel error={guide.error} />}
      {guide.data && <Result g={guide.data} startHref={own ? startHref : null} />}
    </div>
  )
}

const MARK = { PASS: ['✓', 'check-yes', 'Passed'], FAIL: ['✕', 'check-no', 'Not met'], LIMIT: ['−', 'check-less', 'Reduces payment'], INFO: ['ⓘ', '', 'Note'] } as const

function Result({ g, startHref }: { g: Guide; startHref: string | null }) {
  const approver = g.routedTo === 'SENIOR_CLAIMS_MANAGER' ? 'A senior claims manager' : 'A claims officer'
  return (
    <section aria-live="polite" className="claim-result">
      <div className={`verdict ${g.eligible === false ? 'verdict-no' : g.eligible ? 'verdict-yes' : ''}`}>
        {g.maternity ? (
          <>
            <h2>Check the maternity benefit first</h2>
            <p>
              {g.planName} maternity cover: <strong>{g.maternity}</strong>. We don’t estimate maternity amounts; please
              confirm with customer care.
            </p>
          </>
        ) : g.eligible ? (
          <>
            <h2>You can claim. Estimated payment {formatINR(g.payableAmount!)}</h2>
            <p>You would pay about {formatINR(g.youPay!)} yourself.</p>
          </>
        ) : (
          <>
            <h2>This would not be paid under the rules</h2>
            <p>
              See the rule marked “Not met” below.
              {g.firstPayableDate > BUSINESS_DATE && <> Waiting periods end on {formatDate(g.firstPayableDate)}.</>}
            </p>
          </>
        )}
        <p className="field-hint">
          {g.planName}, wording {g.wordingVersion}. An estimate, not a decision: a claims officer decides every claim.
        </p>
      </div>

      <h2>Rules that apply to you</h2>
      <ul className="checks">
        {g.rules.map((r) => (
          <li key={r.title} className={MARK[r.status][1]}>
            <span aria-hidden="true">{MARK[r.status][0]}</span>
            <span>
              <strong>{r.title}</strong>
              <span className="visually-hidden"> ({MARK[r.status][2]})</span>
              <span className="field-hint">{r.detail}</span>
            </span>
          </li>
        ))}
      </ul>

      <h2>Your next steps</h2>
      <ol className="claim-steps">
        <li>
          <strong>Collect these documents.</strong>
          <ul>
            {g.documents.map((doc) => (
              <li key={doc.name}>
                {doc.name} <span className="muted">({doc.when.toLowerCase()})</span>
              </li>
            ))}
          </ul>
        </li>
        <li>
          <strong>Raise the claim</strong> with the patient, hospital, admission date and estimate.
        </li>
        <li>
          <strong>Upload the documents</strong> on the claim page and follow the tracker.
        </li>
        <li>
          <strong>Decision.</strong> {approver} decides within three working days of a complete file.
        </li>
      </ol>
      {startHref ? (
        <Link className="btn btn-primary" to={startHref}>
          Start this claim now
        </Link>
      ) : (
        <p>
          To file a claim you need an active policy. <Link to="/login?next=/claim">Sign in</Link> or{' '}
          <Link to={`/plans/${g.planCode}`}>see this plan</Link>.
        </p>
      )}
    </section>
  )
}

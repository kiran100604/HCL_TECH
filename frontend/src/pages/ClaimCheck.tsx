import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router'
import { simulateClaim, type SimulationCase, type SimulationResult } from '../api/simulator'
import { ErrorPanel, Loading } from '../components/common'
import { COVER_OPTIONS } from '../lib/cover'
import { formatDate, formatINR, formatLakh } from '../lib/format'

const BLOCKING = ['NOT_IN_FORCE', 'INITIAL_WAIT', 'PED_WAIT']
const DEDUCTION = ['NON_PAYABLE_DEDUCTED', 'COPAY', 'SUM_INSURED_CAP']

const STORIES: { name: string; case: Omit<SimulationCase, 'sumInsured'> }[] = [
  { name: 'Dengue, 3 weeks after buying', case: { daysAfterStart: 21, accident: false, preExisting: false, bill: 80000, consumables: 6000 } },
  { name: 'Road accident, next day', case: { daysAfterStart: 1, accident: true, preExisting: false, bill: 150000, consumables: 12000 } },
  { name: 'Declared diabetes, after 18 months', case: { daysAfterStart: 540, accident: false, preExisting: true, bill: 200000, consumables: 15000 } },
  { name: 'Large surgery, after 3 years', case: { daysAfterStart: 1100, accident: false, preExisting: false, bill: 650000, consumables: 40000 } },
]

function ago(days: number): string {
  if (days < 60) return `${days} day${days === 1 ? '' : 's'}`
  const months = Math.round(days / 30.4)
  return `about ${months} months`
}

export function ClaimCheckPage() {
  const [form, setForm] = useState<SimulationCase>({ sumInsured: 1000000, ...STORIES[2]!.case })
  const set = (patch: Partial<SimulationCase>) => setForm((f) => ({ ...f, ...patch }))
  const asked = useDeferredValue(form)
  const valid = asked.bill > 0 && asked.consumables <= asked.bill
  const sim = useQuery({
    queryKey: ['simulate', asked],
    queryFn: () => simulateClaim(asked),
    enabled: valid,
    placeholderData: (prev) => prev,
  })

  return (
    <div className="claim-check">
      <h1>Will it pay? Test a claim before you buy</h1>
      <p className="lead">
        Describe a hospital stay and see what each plan would pay, and why. It runs the same rules engine that checks real
        claims. No AI, no sign-up, nothing saved.
      </p>

      <div className="stories" role="group" aria-label="Example situations">
        {STORIES.map((s) => (
          <button
            key={s.name}
            type="button"
            className="btn btn-secondary btn-small"
            aria-pressed={Object.entries(s.case).every(([k, v]) => form[k as keyof SimulationCase] === v)}
            onClick={() => set(s.case)}
          >
            {s.name}
          </button>
        ))}
      </div>

      <form className="card" onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label htmlFor="sim-days">
            Admitted <strong>{ago(form.daysAfterStart)}</strong> after the policy starts
          </label>
          <input
            id="sim-days"
            type="range"
            min={0}
            max={1200}
            value={form.daysAfterStart}
            onChange={(e) => set({ daysAfterStart: Number(e.target.value) })}
          />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="sim-bill">Hospital bill (₹)</label>
            <input id="sim-bill" type="number" min={1} value={form.bill || ''} onChange={(e) => set({ bill: Math.floor(Number(e.target.value)) })} />
          </div>
          <div className="field">
            <label htmlFor="sim-consumables">Of which consumables (₹)</label>
            <input id="sim-consumables" type="number" min={0} value={form.consumables} onChange={(e) => set({ consumables: Math.floor(Number(e.target.value)) })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="sim-cover">Cover amount</label>
          <select id="sim-cover" value={form.sumInsured} onChange={(e) => set({ sumInsured: Number(e.target.value) })}>
            {COVER_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {formatLakh(c)}
              </option>
            ))}
          </select>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={form.accident} onChange={(e) => set({ accident: e.target.checked })} />
          It was an accident
        </label>{' '}
        <label className="checkbox">
          <input type="checkbox" checked={form.preExisting} onChange={(e) => set({ preExisting: e.target.checked })} />
          For a condition declared at purchase
        </label>
      </form>

      {!valid ? (
        <p className="alert alert-warn">Enter a bill amount, with consumables no larger than the bill.</p>
      ) : sim.isPending ? (
        <Loading label="Checking every plan…" />
      ) : sim.isError ? (
        <ErrorPanel error={sim.error} />
      ) : (
        <section aria-labelledby="sim-results" aria-live="polite">
          <h2 id="sim-results">What each plan would pay</h2>
          {sim.data.results.map((r) => (
            <Outcome key={r.planCode} r={r} bill={asked.bill} />
          ))}
          <p className="field-hint">
            An estimate, not a decision: a claims officer decides every claim. It assumes the policy starts today and is
            renewed without a break, and it does not apply room rent limits.
          </p>
        </section>
      )}
    </div>
  )
}

function Outcome({ r, bill }: { r: SimulationResult; bill: number }) {
  const share = Math.round((r.payableAmount / bill) * 100)
  return (
    <article className="outcome" aria-label={r.planName}>
      <header className="row-between">
        <div>
          <h3>{r.planName}</h3>
          <span className="field-hint">
            {r.insurer} · wording {r.version}
          </span>
        </div>
        <p className="outcome-amount">
          <strong>{formatINR(r.payableAmount)}</strong>
          <span className="field-hint">you pay {formatINR(r.youPay)}</span>
        </p>
      </header>
      <div className="meter" role="img" aria-label={`Plan pays ${share}% of the bill`}>
        <span style={{ width: `${share}%` }} />
      </div>
      <ul className="checks">
        {r.reasons.map((x) => {
          const kind = BLOCKING.includes(x.code) ? 'no' : DEDUCTION.includes(x.code) ? 'less' : 'yes'
          return (
            <li key={x.code} className={`check-${kind}`}>
              <span aria-hidden="true">{kind === 'no' ? '✕' : kind === 'less' ? '−' : '✓'}</span>
              <span>
                {x.message} <span className="field-hint">Rule: {x.section}, wording {x.version}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {!r.eligible && r.firstPayableDay > 0 && (
        <p>
          Payable for admissions from <strong>{formatDate(r.firstPayableDate)}</strong>, if you buy today.
        </p>
      )}
      {r.roomRentRule !== 'Any room' && <p className="field-hint">Also check the room rent rule: {r.roomRentRule}.</p>}
      <Link to={`/plans/${r.planCode}`}>See claim rules and steps<span className="visually-hidden"> for {r.planName}</span></Link>
    </article>
  )
}

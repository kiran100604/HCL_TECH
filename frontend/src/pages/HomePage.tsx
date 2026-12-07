import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { membersToParam, qs } from '../api/endpoints'
import { useAuth } from '../auth/authState'
import { PlanBrowser } from '../components/PlanBrowser'
import type { Member, Relationship } from '../api/types'
import { TextField } from '../components/Field'
import { Term } from '../components/Term'
import { COVER_OPTIONS } from '../lib/cover'
import { formatLakh } from '../lib/format'
import { RELATIONSHIP_LABEL, RELATIONSHIPS, validateMembers } from '../lib/members'
import { quickQuoteDraft } from '../lib/session'
import { MOBILE_RE, PIN_RE } from '../lib/validation'

interface Row {
  key: number
  relationship: Relationship
  age: string
}

const MAX_MEMBERS = 6

let rowSeq = 0
const newRow = (relationship: Relationship, age = ''): Row => ({ key: ++rowSeq, relationship, age })

const DEMO_FAMILY: Member[] = [
  { relationship: 'SELF', age: 35 },
  { relationship: 'SPOUSE', age: 33 },
  { relationship: 'SON', age: 6 },
]

export function HomePage() {
  const navigate = useNavigate()
  const { token } = useAuth()
  const draft = quickQuoteDraft.get()
  const [rows, setRows] = useState<Row[]>(() =>
    draft?.members.length ? draft.members.map((m) => newRow(m.relationship, String(m.age))) : [newRow('SELF')],
  )
  const [cover, setCover] = useState<number>(draft?.cover ?? 1000000)
  const [pin, setPin] = useState(draft?.pin ?? '')
  const [mobile, setMobile] = useState(draft?.mobile ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [memberErrors, setMemberErrors] = useState<ReturnType<typeof validateMembers>>({})

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  function addRow() {
    const has = (rel: Relationship) => rows.some((r) => r.relationship === rel)
    setRows((rs) => [...rs, newRow(!has('SELF') ? 'SELF' : !has('SPOUSE') ? 'SPOUSE' : 'SON')])
  }

  function fillDemo() {
    setRows(DEMO_FAMILY.map((m) => newRow(m.relationship, String(m.age))))
    setCover(1000000)
    setPin('411013')
    setErrors({})
    setMemberErrors({})
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const mErrs = validateMembers(rows)
    const fErrs: Record<string, string> = {}
    if (!PIN_RE.test(pin)) fErrs.pin = 'Enter a 6-digit PIN code.'
    if (mobile && !MOBILE_RE.test(mobile)) fErrs.mobile = 'Enter a 10-digit mobile number, or leave it empty.'
    setMemberErrors(mErrs)
    setErrors(fErrs)
    if (Object.keys(mErrs).length || Object.keys(fErrs).length) return
    const members: Member[] = rows.map((r) => ({ relationship: r.relationship, age: Number(r.age) }))
    quickQuoteDraft.set({ members, cover, pin, mobile })
    navigate('/plans' + qs({ members: membersToParam(members), cover, pin }))
  }

  return (
    <div className="home">
      <section className="tile tile-hero">
        <h1>Health cover for your family, priced in the open</h1>
        <p className="lead">
          Compare four plans side by side and see exactly how each premium is calculated. No sign-up needed for a quote.
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#browse">
            Browse all plans
          </a>
          {token ? (
            <Link className="btn btn-secondary" to="/account">
              My insurance
            </Link>
          ) : (
            <>
              <Link className="btn btn-secondary" to="/login">
                Sign in
              </Link>
              <Link className="btn btn-secondary" to="/register">
                Create account
              </Link>
            </>
          )}
        </div>
        <p className="muted">Browse and price freely. We ask you to sign in only when you buy.</p>
      </section>

      <section className="tile" id="browse" aria-labelledby="browse-title">
        <h2 id="browse-title">All plans, and when you can claim</h2>
        <PlanBrowser />
      </section>

      <section className="tile tile-parchment" id="quote">
        <form className="card quick-quote" onSubmit={submit} noValidate aria-labelledby="qq-title">
          <h2 id="qq-title">Quick quote</h2>
          <fieldset>
            <legend>Who do you want to cover?</legend>
            <ul className="member-rows">
              {rows.map((r, i) => (
                <li key={r.key} className="member-row">
                  <div className="field">
                    <label htmlFor={`rel-${r.key}`}>Person {i + 1}</label>
                    <select
                      id={`rel-${r.key}`}
                      value={r.relationship}
                      onChange={(e) => update(r.key, { relationship: e.target.value as Relationship })}
                    >
                      {RELATIONSHIPS.map((rel) => (
                        <option key={rel} value={rel}>
                          {RELATIONSHIP_LABEL[rel]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <TextField
                    id={`age-${r.key}`}
                    label="Age"
                    inputMode="numeric"
                    value={r.age}
                    onChange={(v) => update(r.key, { age: v.replace(/\D/g, '').slice(0, 2) })}
                    error={memberErrors[i]}
                    className="field-age"
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    disabled={rows.length === 1}
                    aria-label={`Remove person ${i + 1} (${RELATIONSHIP_LABEL[r.relationship]})`}
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                </li>
              ))}
            </ul>
            {memberErrors.form && (
              <p className="field-error" role="alert">
                <span aria-hidden="true">⚠ </span>
                {memberErrors.form}
              </p>
            )}
            <div className="row-actions">
              <button type="button" className="btn btn-secondary" onClick={addRow} disabled={rows.length >= MAX_MEMBERS}>
                + Add a person
              </button>
              <button type="button" className="btn btn-link" onClick={fillDemo}>
                Try the demo family (35, 33, 6 in Pune)
              </button>
            </div>
          </fieldset>

          <fieldset>
            <legend>
              <Term name="sum insured">Cover amount</Term>
            </legend>
            <div className="segmented" role="radiogroup" aria-label="Cover amount">
              {COVER_OPTIONS.map((c) => (
                <label key={c} className={`segment${cover === c ? ' segment-on' : ''}`}>
                  <input type="radio" name="cover" value={c} checked={cover === c} onChange={() => setCover(c)} />
                  {formatLakh(c)}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid-2">
            <TextField
              label="PIN code"
              inputMode="numeric"
              autoComplete="postal-code"
              value={pin}
              onChange={(v) => setPin(v.replace(/\D/g, '').slice(0, 6))}
              error={errors.pin}
            />
            <TextField
              label="Mobile (optional)"
              inputMode="numeric"
              autoComplete="tel-national"
              value={mobile}
              onChange={(v) => setMobile(v.replace(/\D/g, '').slice(0, 10))}
              error={errors.mobile}
              hint="We fill it in for you if you register."
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block">
            See plans and premiums
          </button>
        </form>
      </section>

      <section className="tile tile-dark" aria-labelledby="why-title">
        <h2 id="why-title">Know what you are buying.</h2>
        <ul className="stats">
          <li>
            <strong>4</strong>
            <span>plans from 3 insurers compared</span>
          </li>
          <li>
            <strong>11,500+</strong>
            <span>
              hospitals, at most, for <Term name="cashless">cashless</Term> treatment
            </span>
          </li>
          <li>
            <strong>30 days</strong>
            <span>
              of <Term name="free-look period">free-look period</Term>
            </span>
          </li>
          <li>
            <strong>5%</strong>
            <span>online discount</span>
          </li>
        </ul>
      </section>
    </div>
  )
}

import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { createQuote, getAddons, membersToParam, previewQuote, qs } from '../api/endpoints'
import type { AddonCode, FamilyType, PremiumBreakdown, QuoteRequest } from '../api/types'
import { useAuth } from '../auth/authState'
import { ClaimRules } from '../components/ClaimRules'
import { ErrorPanel, Loading } from '../components/common'
import { Progress } from '../components/Progress'
import { Term } from '../components/Term'
import { COVER_OPTIONS, isValidCover } from '../lib/cover'
import { formatFactor, formatINR, formatLakh, formatLakhShort, formatSignedINR } from '../lib/format'
import { describeMembers, parseMembersParam } from '../lib/members'
import { pendingSelection } from '../lib/session'

const FAMILY_LABEL: Record<FamilyType, string> = {
  '1A': '1 adult',
  '2A': '2 adults',
  '2A1C': '2 adults and 1 child',
  '2A2C': '2 adults and 2 children',
  UNSUPPORTED: 'not rated',
}
const ADDON_CODES: AddonCode[] = ['CRITICAL_ILLNESS', 'PERSONAL_ACCIDENT', 'OUTPATIENT']

interface Change {
  kind: 'cover' | 'addon'
  reason: string
  before: PremiumBreakdown
}

/** "What changed" cue. The only arithmetic is the difference of two server totals (CONTRACT.md §6). */
export function ChangeCue({ change, after }: { change: Change; after: PremiumBreakdown }) {
  const b = change.before
  if (b.status !== 'OK' || after.status !== 'OK' || b.total === null || after.total === null) {
    return (
      <p className="cue" role="status">
        <span aria-hidden="true">ⓘ </span>
        Because {change.reason}: {after.message ?? 'the premium has been updated.'}
      </p>
    )
  }
  const totalDelta = after.total - b.total
  if (change.kind === 'cover' && b.planPremium !== null && after.planPremium !== null) {
    const planDelta = after.planPremium - b.planPremium
    return (
      <p className="cue" role="status" data-testid="change-cue">
        <span aria-hidden="true">{planDelta >= 0 ? '▲ ' : '▼ '}</span>
        <strong>{formatSignedINR(planDelta)}</strong> because {change.reason} (plan premium{' '}
        {formatINR(b.planPremium)} → {formatINR(after.planPremium)}). Total payable {formatSignedINR(totalDelta)}, now{' '}
        {formatINR(after.total)}.
      </p>
    )
  }
  return (
    <p className="cue" role="status" data-testid="change-cue">
      <span aria-hidden="true">{totalDelta >= 0 ? '▲ ' : '▼ '}</span>
      <strong>{formatSignedINR(totalDelta)}</strong> because {change.reason}. Total payable now {formatINR(after.total)}.
    </p>
  )
}

export function BreakdownTable({ b }: { b: PremiumBreakdown }) {
  if (b.status !== 'OK' || b.planPremium === null) return null
  return (
    <table className="breakdown">
      <caption className="visually-hidden">Premium breakdown for {b.planName}</caption>
      <tbody>
        <tr>
          <th scope="row">
            Base premium <span className="muted">({b.planName}, {formatLakh(b.sumInsured)})</span>
          </th>
          <td>{formatINR(b.basePremium!)}</td>
        </tr>
        <tr>
          <th scope="row">
            Family factor <span className="muted">({FAMILY_LABEL[b.familyType]})</span>
          </th>
          <td>× {formatFactor(b.familyFactor!)}</td>
        </tr>
        <tr>
          <th scope="row">
            Age factor <span className="muted">(eldest member {b.eldestAge})</span>
          </th>
          <td>× {formatFactor(b.ageFactor!)}</td>
        </tr>
        <tr className="subtotal">
          <th scope="row">
            Plan premium <span className="muted">(rounded to the nearest rupee)</span>
          </th>
          <td data-testid="plan-premium">{formatINR(b.planPremium)}</td>
        </tr>
        <tr>
          <th scope="row">Online discount ({b.discountPct}% of the plan premium)</th>
          <td>{formatINR(-(b.discount ?? 0))}</td>
        </tr>
        {b.addons.map((a) => (
          <tr key={a.code}>
            <th scope="row">
              <Term name="add-on">Add-on</Term>: {a.name}
            </th>
            <td>{formatSignedINR(a.price)}</td>
          </tr>
        ))}
        <tr>
          <th scope="row">Taxes ({b.taxPct}%)</th>
          <td>{formatINR(b.taxes ?? 0)}</td>
        </tr>
        <tr className="total">
          <th scope="row">Total payable for 1 year</th>
          <td data-testid="total">{formatINR(b.total!)}</td>
        </tr>
        <tr>
          <th scope="row">Monthly equivalent</th>
          <td data-testid="monthly">about {formatINR(b.monthly!)} a month</td>
        </tr>
      </tbody>
    </table>
  )
}

export function BreakdownPage() {
  const { code = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { token } = useAuth()
  const members = parseMembersParam(params.get('members'))
  const coverParam = Number(params.get('cover'))
  const cover = isValidCover(coverParam) ? coverParam : 1000000
  const addons = (params.get('addons') ?? '').split(',').filter((a): a is AddonCode => ADDON_CODES.includes(a as AddonCode))
  const [change, setChange] = useState<Change | null>(null)

  const request: QuoteRequest | null = members ? { planCode: code, sumInsured: cover, members, addons } : null
  const preview = useQuery({
    queryKey: ['preview', code, cover, params.get('members'), addons.join(',')],
    queryFn: () => previewQuote(request!),
    enabled: !!request,
    placeholderData: (prev) => prev,
  })
  const addonList = useQuery({ queryKey: ['addons'], queryFn: getAddons, staleTime: Infinity })

  const buy = useMutation({
    mutationFn: createQuote,
    onSuccess: (q) => navigate(`/buy/${encodeURIComponent(q.quoteRef)}`),
  })

  function setSelection(nextCover: number, nextAddons: AddonCode[]) {
    const next = new URLSearchParams(params)
    next.set('cover', String(nextCover))
    if (nextAddons.length) next.set('addons', ADDON_CODES.filter((c) => nextAddons.includes(c)).join(','))
    else next.delete('addons')
    setParams(next, { replace: true })
  }

  function changeCover(next: number) {
    if (next === cover) return
    if (preview.data && !preview.isPlaceholderData)
      setChange({ kind: 'cover', reason: `cover went from ${formatLakhShort(cover)} to ${formatLakhShort(next)}`, before: preview.data })
    setSelection(next, addons)
  }
  function toggleAddon(c: AddonCode, name: string) {
    const on = addons.includes(c)
    if (preview.data && !preview.isPlaceholderData)
      setChange({ kind: 'addon', reason: on ? `you removed ${name}` : `you added ${name}`, before: preview.data })
    setSelection(cover, on ? addons.filter((x) => x !== c) : [...addons, c])
  }

  function onBuy() {
    if (!request) return
    if (!token) {
      pendingSelection.set({ planCode: code, sumInsured: cover, members: request.members, addons })
      navigate('/register?next=buy')
      return
    }
    buy.mutate(request)
  }

  if (!members)
    return (
      <div className="breakdown-page">
        <p>
          <Link to="/plans">← All plans</Link>
        </p>
        <h1>Plan details</h1>
        <p className="lead">
          To see your price and buy, tell us who to cover. <Link to="/">Get a quick quote</Link>.
        </p>
        <ClaimRules code={code} />
      </div>
    )

  const b = preview.data
  const backHref = '/plans' + qs({ members: membersToParam(members), cover })

  return (
    <div className="breakdown-page">
      <Progress step={2} />
      <p>
        <Link to={backHref}>← Back to plans</Link>
      </p>
      <h1>{b ? b.planName : 'Premium breakdown'}</h1>
      <p className="lead">
        For {describeMembers(members)}. Every number below comes from our pricing engine.
      </p>

      <div className="breakdown-layout">
        <section className="card" aria-labelledby="bd-title" aria-busy={preview.isFetching}>
          <h2 id="bd-title">How your premium is calculated</h2>
          {preview.isPending ? (
            <Loading label="Calculating…" />
          ) : preview.isError ? (
            <ErrorPanel error={preview.error} />
          ) : b ? (
            <>
              {change && !preview.isPlaceholderData && b !== change.before && <ChangeCue change={change} after={b} />}
              {b.status === 'OK' ? (
                <>
                  <p className="formula" data-testid="formula">
                    {formatINR(b.basePremium!)} × {formatFactor(b.familyFactor!)} × {formatFactor(b.ageFactor!)} ={' '}
                    <strong>{formatINR(b.planPremium!)}</strong>
                  </p>
                  <BreakdownTable b={b} />
                </>
              ) : (
                <p className="price-unavailable" role="note">
                  <span aria-hidden="true">ⓘ </span>
                  {b.message}
                </p>
              )}
            </>
          ) : null}
        </section>

        <aside className="card" aria-labelledby="opts-title">
          <h2 id="opts-title">Adjust your cover</h2>
          <div className="field">
            <label htmlFor="bd-cover">Cover amount</label>
            <select id="bd-cover" value={cover} onChange={(e) => changeCover(Number(e.target.value))}>
              {COVER_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {formatLakh(c)}
                </option>
              ))}
            </select>
            <p className="field-hint">
              Cover is your <Term name="sum insured">sum insured</Term>: the most we pay in a policy year.
            </p>
          </div>
          <fieldset>
            <legend>
              <Term name="add-on">Add-ons</Term>
            </legend>
            {addonList.isPending ? (
              <Loading label="Loading add-ons…" />
            ) : addonList.isError ? (
              <ErrorPanel error={addonList.error} />
            ) : (
              addonList.data.map((a) => (
                <label key={a.code} className="checkbox addon">
                  <input
                    type="checkbox"
                    checked={addons.includes(a.code)}
                    onChange={() => toggleAddon(a.code, a.name)}
                  />
                  <span>
                    {a.name} <strong>{formatSignedINR(a.price)}</strong> a year
                    <span className="field-hint">{a.description}</span>
                  </span>
                </label>
              ))
            )}
          </fieldset>
        </aside>
      </div>

      <ClaimRules code={code} />

      <div className="buy-bar">
        <div className="wrap buy-row">
          {buy.isError && <ErrorPanel error={buy.error} />}
          <div className="buy-summary">
            {b?.status === 'OK' && b.total !== null && (
              <strong aria-hidden="true">{formatINR(b.total)} for 1 year</strong>
            )}
            {!token && <span className="field-hint">You’ll create an account or sign in next. Your choices are kept.</span>}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onBuy}
            disabled={!b || b.status !== 'OK' || buy.isPending}
          >
            {buy.isPending ? 'Saving your quote…' : 'Buy this plan'}
          </button>
        </div>
      </div>
    </div>
  )
}

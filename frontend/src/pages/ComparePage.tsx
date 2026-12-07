import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { comparePlans, getPlans, membersToParam, qs } from '../api/endpoints'
import type { PlanCard } from '../api/types'
import { ErrorPanel, Loading } from '../components/common'
import { copayLabel, monthsLabel } from '../lib/planLabels'
import { Term } from '../components/Term'
import { bestIndexes, type Better } from '../lib/compare'
import { isValidCover } from '../lib/cover'
import { formatINR, formatLakh } from '../lib/format'
import { describeMembers, parseMembersParam } from '../lib/members'
import { compareSelection } from '../lib/session'
import { MAX_COMPARE } from '../lib/useCompareSelection'

// Text facts are ranked only for values we recognise; anything else is shown without a highlight.
const ROOM_RANK: Record<string, number> = { 'any room': 3, 'single private room': 2 }
const RESTORATION_RANK: Record<string, number> = { unlimited: 3, 'once a year': 2, none: 1 }
const rank = (table: Record<string, number>, v: string) => table[v.trim().toLowerCase()] ?? null
const maternityRank = (v: string) => (v.trim().toLowerCase() === 'not covered' ? 0 : 1)

interface RowDef {
  key: string
  label: ReactNode
  render: (p: PlanCard) => ReactNode
  score?: (p: PlanCard) => number | null | undefined
  better?: Better
  bestLabel?: string
}

const ROWS: RowDef[] = [
  {
    key: 'premium',
    label: (
      <>
        Annual <Term name="premium">premium</Term>
      </>
    ),
    render: (p) =>
      p.pricing?.status === 'OK' && p.pricing.planPremium !== null ? (
        <strong>{formatINR(p.pricing.planPremium)}</strong>
      ) : p.pricing ? (
        <span className="muted">{p.pricing.message}</span>
      ) : (
        <span className="muted">Get a quote to see</span>
      ),
    score: (p) => (p.pricing?.status === 'OK' ? p.pricing.planPremium : null),
    better: 'low',
    bestLabel: 'Cheapest',
  },
  {
    key: 'total',
    label: 'Payable after 5% online discount',
    render: (p) => (p.pricing?.status === 'OK' && p.pricing.total !== null ? formatINR(p.pricing.total) : '—'),
    score: (p) => (p.pricing?.status === 'OK' ? p.pricing.total : null),
    better: 'low',
    bestLabel: 'Cheapest',
  },
  { key: 'insurer', label: 'Insurer', render: (p) => p.insurer },
  {
    key: 'room',
    label: <Term name="room rent limit">Room rent</Term>,
    render: (p) => p.roomRentRule,
    score: (p) => rank(ROOM_RANK, p.roomRentRule),
    better: 'high',
  },
  {
    key: 'copay',
    label: <Term name="co-payment">Co-payment</Term>,
    render: (p) => (p.copayPct > 0 ? `${copayLabel(p.copayPct)} of each claim` : copayLabel(p.copayPct)),
    score: (p) => p.copayPct,
    better: 'low',
  },
  {
    key: 'ped',
    label: <Term name="pre-existing disease">Wait for existing conditions</Term>,
    render: (p) => monthsLabel(p.pedWaitingMonths),
    score: (p) => p.pedWaitingMonths,
    better: 'low',
    bestLabel: 'Shortest',
  },
  {
    key: 'restoration',
    label: <Term name="restoration">Restoration of cover</Term>,
    render: (p) => p.restoration,
    score: (p) => rank(RESTORATION_RANK, p.restoration),
    better: 'high',
  },
  {
    key: 'maternity',
    label: <Term name="maternity cover">Maternity</Term>,
    render: (p) => p.maternity,
    score: (p) => maternityRank(p.maternity),
    better: 'high',
  },
  {
    key: 'cashless',
    label: <Term name="cashless hospitals">Cashless hospitals</Term>,
    render: (p) => p.cashlessHospitals.toLocaleString('en-IN'),
    score: (p) => p.cashlessHospitals,
    better: 'high',
    bestLabel: 'Most',
  },
  {
    key: 'csr',
    label: <Term name="claim settlement ratio">Claims settled</Term>,
    render: (p) => `${p.csrPct}%`,
    score: (p) => p.csrPct,
    better: 'high',
    bestLabel: 'Highest',
  },
  {
    key: 'popular',
    label: 'Popular choice',
    render: (p) => (p.popular ? 'Yes' : 'No'),
  },
]

export function ComparePage() {
  const [params, setParams] = useSearchParams()
  const allCodes = (params.get('codes') ?? '').split(',').filter(Boolean)
  const codes = allCodes.slice(0, MAX_COMPARE)
  const members = parseMembersParam(params.get('members'))
  const coverRaw = Number(params.get('cover'))
  const cover = isValidCover(coverRaw) ? coverRaw : null
  const [addCode, setAddCode] = useState('')
  const [limitMessage, setLimitMessage] = useState<string | null>(
    allCodes.length > MAX_COMPARE ? `You can compare up to ${MAX_COMPARE} plans, so only the first ${MAX_COMPARE} are shown.` : null,
  )

  const compare = useQuery({
    queryKey: ['compare', codes.join(','), params.get('members'), cover],
    queryFn: () => comparePlans({ codes, members: members ?? undefined, cover: cover ?? undefined }),
    enabled: codes.length > 0,
    placeholderData: (prev) => prev,
  })
  const catalogue = useQuery({ queryKey: ['plans', 'catalogue'], queryFn: () => getPlans() })

  function setCodes(next: string[]) {
    const p = new URLSearchParams(params)
    p.set('codes', next.join(','))
    setParams(p, { replace: true })
    compareSelection.set(next)
  }
  function addPlan() {
    if (!addCode) return
    if (codes.length >= MAX_COMPARE) {
      setLimitMessage(`You can compare up to ${MAX_COMPARE} plans. Remove one to add another.`)
      return
    }
    setLimitMessage(null)
    setCodes([...codes, addCode])
    setAddCode('')
  }

  const plans = compare.data?.plans ?? []
  const others = (catalogue.data ?? []).filter((p) => !codes.includes(p.code))
  const quoteParams = members && cover ? { members: membersToParam(members), cover } : null

  return (
    <div className="compare-page">
      <p>
        <Link to={'/plans' + qs(quoteParams ?? {})}>← Back to plans</Link>
      </p>
      <h1>Compare plans</h1>
      {members && cover ? (
        <p className="lead">
          Premiums for {describeMembers(members)}, cover {formatLakh(cover)}. Best value in each row is marked{' '}
          <span className="best-mark">✓ Best</span>.
        </p>
      ) : (
        <p className="lead">
          Features only. <Link to="/">Get a quick quote</Link> to compare premiums too.
        </p>
      )}

      <div className="toolbar">
        <div className="field field-inline">
          <label htmlFor="add-plan">Add a plan</label>
          <select id="add-plan" value={addCode} onChange={(e) => setAddCode(e.target.value)}>
            <option value="">Choose a plan…</option>
            {others.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name} ({p.insurer})
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-secondary" onClick={addPlan} disabled={!addCode}>
            Add
          </button>
        </div>
        <span className="muted">
          {codes.length} of {MAX_COMPARE} plans
        </span>
      </div>
      {limitMessage && (
        <p className="alert alert-warn" role="alert">
          <span aria-hidden="true">⚠ </span>
          {limitMessage}
        </p>
      )}

      {codes.length === 0 ? (
        <div className="empty">
          <p>No plans selected yet.</p>
          <Link className="btn btn-primary" to={'/plans' + qs(quoteParams ?? {})}>
            Choose plans to compare
          </Link>
        </div>
      ) : compare.isPending ? (
        <Loading label="Loading comparison…" />
      ) : compare.isError ? (
        <ErrorPanel error={compare.error} />
      ) : (
        <div className="table-scroll">
          <table className="compare-table" aria-busy={compare.isFetching}>
            <caption className="visually-hidden">Side-by-side comparison of {plans.length} plans</caption>
            <thead>
              <tr>
                <td />
                {plans.map((p) => (
                  <th key={p.code} scope="col">
                    <span className="compare-plan-name">{p.name}</span>
                    {p.popular && (
                      <span className="badge badge-info">
                        <span aria-hidden="true">★ </span>Popular
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn btn-link btn-small"
                      onClick={() => setCodes(codes.filter((c) => c !== p.code))}
                    >
                      Remove<span className="visually-hidden"> {p.name}</span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const best = row.score && row.better ? bestIndexes(plans.map(row.score), row.better) : []
                return (
                  <tr key={row.key} data-row={row.key}>
                    <th scope="row">{row.label}</th>
                    {plans.map((p, i) => (
                      <td key={p.code} className={best.includes(i) ? 'best' : undefined}>
                        {row.render(p)}
                        {best.includes(i) && (
                          <span className="best-mark">
                            <span aria-hidden="true">✓ </span>
                            {row.bestLabel ?? 'Best'}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                )
              })}
              {quoteParams && (
                <tr>
                  <th scope="row">Details</th>
                  {plans.map((p) => (
                    <td key={p.code}>
                      {p.pricing?.status === 'OK' ? (
                        <Link to={`/plans/${encodeURIComponent(p.code)}` + qs(quoteParams)}>
                          View breakdown<span className="visually-hidden"> for {p.name}</span>
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

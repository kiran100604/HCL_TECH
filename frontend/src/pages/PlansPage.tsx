import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { getPlans, membersToParam, qs } from '../api/endpoints'
import type { PlanFilter, PlanSort } from '../api/types'
import { ErrorPanel, Loading } from '../components/common'
import { Progress } from '../components/Progress'
import { PlanCard } from '../components/PlanCard'
import { Term } from '../components/Term'
import { isValidCover } from '../lib/cover'
import { formatLakh } from '../lib/format'
import { describeMembers, parseMembersParam } from '../lib/members'
import { MAX_COMPARE, useCompareSelection } from '../lib/useCompareSelection'

const SORTS: { value: PlanSort | ''; label: string }[] = [
  { value: '', label: 'Recommended order' },
  { value: 'PREMIUM', label: 'Premium, lowest first' },
  { value: 'CASHLESS', label: 'Most cashless hospitals' },
  { value: 'CSR', label: 'Highest claims settled' },
]
const FILTERS: { value: PlanFilter; label: string; term: string }[] = [
  { value: 'NO_COPAY', label: 'No co-payment', term: 'co-payment' },
  { value: 'MATERNITY', label: 'Covers maternity', term: 'maternity cover' },
  { value: 'RESTORATION', label: 'Restores cover', term: 'restoration' },
]

export function PlansPage() {
  const [params, setParams] = useSearchParams()
  const members = parseMembersParam(params.get('members'))
  const coverRaw = Number(params.get('cover'))
  const cover = isValidCover(coverRaw) ? coverRaw : null
  const pin = params.get('pin') ?? undefined
  const sort = (params.get('sort') ?? '') as PlanSort | ''
  const filter = (params.get('filter') ?? '').split(',').filter(Boolean) as PlanFilter[]
  const hasQuote = !!members && !!cover

  const plans = useQuery({
    queryKey: ['plans', params.get('members'), cover, pin, sort, filter.join(',')],
    queryFn: () =>
      getPlans({
        members: members ?? undefined,
        cover: cover ?? undefined,
        pin,
        sort: sort || undefined,
        filter,
      }),
    placeholderData: (prev) => prev,
  })

  const { selected, toggle, limitMessage } = useCompareSelection()

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  function toggleFilter(f: PlanFilter) {
    const next = filter.includes(f) ? filter.filter((x) => x !== f) : [...filter, f]
    setParam('filter', next.join(','))
  }

  const quoteParams = hasQuote ? { members: membersToParam(members), cover } : {}
  const compareHref = '/compare' + qs({ codes: selected.join(','), ...quoteParams })

  return (
    <div className="plans-page">
      <Progress step={1} />
      <div className="page-head">
        <h1>Plans</h1>
        {hasQuote ? (
          <p className="lead">
            Premiums for {describeMembers(members)} · <Term name="sum insured">cover</Term> {formatLakh(cover)}
            {pin ? ` · PIN ${pin}` : ''} · <Link to="/">Change</Link>
          </p>
        ) : (
          <p className="lead">
            Showing plan features only. <Link to="/">Get a quick quote</Link> to see the premium for your family.
          </p>
        )}
      </div>

      <div className="toolbar" role="group" aria-label="Sort and filter plans">
        <div className="field field-inline">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => setParam('sort', e.target.value)}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="filters">
          <legend>Only show plans that</legend>
          {FILTERS.map((f) => (
            <label key={f.value} className="checkbox">
              <input type="checkbox" checked={filter.includes(f.value)} onChange={() => toggleFilter(f.value)} />
              {f.label}
            </label>
          ))}
        </fieldset>
      </div>

      {plans.isPending ? (
        <Loading label="Loading plans…" />
      ) : plans.isError ? (
        <ErrorPanel error={plans.error} />
      ) : plans.data.length === 0 ? (
        <div className="empty">
          <p>No plan matches all of these filters.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setParam('filter', '')}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="plan-grid" aria-busy={plans.isFetching}>
          {plans.data.map((card) => (
            <PlanCard
              key={card.code}
              card={card}
              compareChecked={selected.includes(card.code)}
              onToggleCompare={toggle}
              breakdownHref={hasQuote ? `/plans/${encodeURIComponent(card.code)}` + qs(quoteParams) : null}
            />
          ))}
        </div>
      )}

      <div className={`compare-bar${selected.length || limitMessage ? '' : ' is-idle'}`} aria-live="polite">
        <span>
          {selected.length} of {MAX_COMPARE} plans selected to compare
        </span>
        {selected.length >= 2 ? (
          <Link className="btn btn-secondary" to={compareHref}>
            Compare selected ({selected.length})
          </Link>
        ) : (
          <span className="muted">Tick 2 or 3 plans to compare them side by side.</span>
        )}
        {limitMessage && (
          <p className="alert alert-warn" role="alert">
            <span aria-hidden="true">⚠ </span>
            {limitMessage}
          </p>
        )}
      </div>
    </div>
  )
}

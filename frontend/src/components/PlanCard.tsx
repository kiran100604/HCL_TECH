import { Link } from 'react-router'
import type { PlanCard as PlanCardT } from '../api/types'
import { formatINR } from '../lib/format'
import { copayLabel, monthsLabel } from '../lib/planLabels'
import { Badge } from './common'
import { Term } from './Term'

interface Props {
  card: PlanCardT
  compareChecked: boolean
  onToggleCompare: (code: string) => void
  breakdownHref: string | null
}

export function PlanCard({ card, compareChecked, onToggleCompare, breakdownHref }: Props) {
  const p = card.pricing
  const priced = p?.status === 'OK' && p.planPremium !== null
  const headingId = `plan-${card.code}-name`
  return (
    <article className={`plan-card${card.popular ? ' plan-card-popular' : ''}`} aria-labelledby={headingId}>
      <header className="plan-card-head">
        <div>
          <h3 id={headingId}>{card.name}</h3>
          <p className="muted">{card.insurer}</p>
        </div>
        {card.popular && (
          <Badge tone="info">
            <span aria-hidden="true">★ </span>Popular
          </Badge>
        )}
      </header>

      <div className="plan-price" aria-live="polite">
        {priced ? (
          <>
            <p className="price-main">
              <span className="price-amount" data-testid={`premium-${card.code}`}>
                {formatINR(p.planPremium!)}
              </span>{' '}
              <span className="price-unit">a year</span>
            </p>
            {p.total !== null && (
              <p className="price-sub">
                {formatINR(p.total)} after the {p.discountPct}% online discount
                {p.monthly !== null && <> · about {formatINR(p.monthly)} a month</>}
              </p>
            )}
          </>
        ) : p ? (
          <p className="price-unavailable" role="note">
            <span aria-hidden="true">ⓘ </span>
            {p.message ?? 'No premium is available for these inputs.'}
          </p>
        ) : (
          <p className="price-unavailable">Get a quick quote to see your premium.</p>
        )}
      </div>

      <dl className="facts">
        <div>
          <dt>
            <Term name="pre-existing disease">Existing-condition wait</Term>
          </dt>
          <dd>{monthsLabel(card.pedWaitingMonths)}</dd>
        </div>
        <div>
          <dt>
            <Term name="co-payment">Co-payment</Term>
          </dt>
          <dd>
            {card.copayPct > 0 ? (
              <Badge tone="warn">
                <span aria-hidden="true">⚠ </span>
                {copayLabel(card.copayPct)} of each claim
              </Badge>
            ) : (
              copayLabel(card.copayPct)
            )}
          </dd>
        </div>
        <div>
          <dt>
            <Term name="cashless hospitals">Cashless hospitals</Term>
          </dt>
          <dd>{card.cashlessHospitals.toLocaleString('en-IN')}</dd>
        </div>
      </dl>
      <details className="more">
        <summary>More features</summary>
        <dl className="facts">
          <div>
            <dt>
              <Term name="room rent limit">Room rent</Term>
            </dt>
            <dd>{card.roomRentRule}</dd>
          </div>
          <div>
            <dt>
              <Term name="restoration">Restoration</Term>
            </dt>
            <dd>{card.restoration}</dd>
          </div>
          <div>
            <dt>
              <Term name="maternity cover">Maternity</Term>
            </dt>
            <dd>{card.maternity}</dd>
          </div>
          <div>
            <dt>
              <Term name="claim settlement ratio">Claims settled</Term>
            </dt>
            <dd>{card.csrPct}%</dd>
          </div>
        </dl>
      </details>

      <footer className="plan-card-actions">
        <label className="checkbox">
          <input type="checkbox" checked={compareChecked} onChange={() => onToggleCompare(card.code)} />
          Compare
        </label>
        {priced && breakdownHref ? (
          <Link className="btn btn-primary" to={breakdownHref}>
            View breakdown<span className="visually-hidden"> for {card.name}</span>
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" disabled>
            View breakdown<span className="visually-hidden"> for {card.name}</span>
          </button>
        )}
      </footer>
    </article>
  )
}

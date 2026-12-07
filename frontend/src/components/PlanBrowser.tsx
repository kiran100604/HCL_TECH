import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getPlans } from '../api/endpoints'
import { copayLabel, monthsLabel } from '../lib/planLabels'
import { ErrorPanel, Loading } from './common'

/** Every plan on sale, open to anyone: no sign-up and no family details needed. */
export function PlanBrowser() {
  const plans = useQuery({ queryKey: ['plans', 'catalogue'], queryFn: () => getPlans() })
  if (plans.isPending) return <Loading label="Loading plans…" />
  if (plans.isError) return <ErrorPanel error={plans.error} />
  return (
    <ul className="browse-grid">
      {plans.data.map((p) => (
        <li key={p.code} className="browse-card">
          <h3>{p.name}</h3>
          <p className="muted">{p.insurer}</p>
          <dl>
            <dt>Wait for declared conditions</dt>
            <dd>{monthsLabel(p.pedWaitingMonths)}</dd>
            <dt>Co-payment</dt>
            <dd>{copayLabel(p.copayPct)}</dd>
            <dt>Cashless hospitals</dt>
            <dd>{p.cashlessHospitals.toLocaleString('en-IN')}</dd>
          </dl>
          <Link className="btn btn-secondary btn-small" to={`/plans/${encodeURIComponent(p.code)}`}>
            Details and claim rules<span className="visually-hidden"> for {p.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

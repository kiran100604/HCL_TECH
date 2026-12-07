import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getClaims, getPolicies } from '../api/endpoints'
import { getUnfinished } from '../api/flow'
import { useAuth } from '../auth/authState'
import { ErrorPanel, KycBadge, Loading } from '../components/common'
import { formatDate, formatINR, formatLakh } from '../lib/format'
import { CLAIM_STAFF } from './labels'
import { Status } from './shared'

/** The signed-in home: carry on a purchase, manage policies, follow claims. */
export function AccountPage() {
  const { token, me, loadingMe } = useAuth()
  if (!token)
    return (
      <div className="narrow">
        <h1>My insurance</h1>
        <p>
          <Link to="/login?next=/account">Sign in</Link> to see your policies and claims.
        </p>
      </div>
    )
  if (loadingMe || !me) return <Loading />
  return (
    <div className="page-narrow stack">
      <h1>My insurance</h1>
      <p>
        {me.fullName} · <KycBadge status={me.kycStatus} /> · PAN {me.panMasked ?? 'not given'} · Mobile {me.mobileMasked}{' '}
        {me.mobileVerified ? '(verified)' : <Link to="/register/verify">Verify now</Link>}
      </p>
      {me.role === 'CUSTOMER' ? (
        <CustomerSections id={me.id} />
      ) : CLAIM_STAFF.includes(me.role) ? (
        <Link className="btn btn-primary" to="/staff/claims">
          Open the claims queue
        </Link>
      ) : null}
    </div>
  )
}

function CustomerSections({ id }: { id: number }) {
  const unfinished = useQuery({ queryKey: ['unfinished', id], queryFn: getUnfinished, retry: false })
  const policies = useQuery({ queryKey: ['policies', id], queryFn: getPolicies })
  const claims = useQuery({ queryKey: ['claims', id], queryFn: getClaims })
  return (
    <>
      {!!unfinished.data?.length && (
        <section className="stack" aria-labelledby="resume-title">
          <h2 id="resume-title">Continue where you left off</h2>
          {unfinished.data.map((p) => (
            <article className="card row-between" key={p.id}>
              <span>
                <strong>{p.planName}</strong> · {formatINR(p.amountDue)} a year
                <span className="field-hint">
                  {p.status === 'ACCEPTED' ? 'Accepted, waiting for payment' : 'Health details not submitted yet'} · valid
                  till {formatDate(p.validTill)}
                </span>
              </span>
              <Link className="btn btn-primary" to={p.status === 'ACCEPTED' ? `/pay/${p.id}` : `/buy/${p.quoteRef}`}>
                {p.status === 'ACCEPTED' ? 'Pay now' : 'Continue'}
              </Link>
            </article>
          ))}
        </section>
      )}

      <section className="stack" aria-labelledby="pol-title">
        <h2 id="pol-title">Your policies</h2>
        {policies.isPending && <Loading />}
        {policies.isError && <ErrorPanel error={policies.error} />}
        {policies.data?.length === 0 && <div className="empty">No policies yet.</div>}
        {policies.data?.map((p) => (
          <article className="card" key={p.id}>
            <div className="row-between">
              <h3>{p.planName}</h3>
              <Status value={p.displayStatus ?? p.status} />
            </div>
            <p>
              {p.policyNo} · {formatLakh(p.sumInsured)} · till {formatDate(p.endDate)}
            </p>
            <div className="row-actions">
              <Link className="btn btn-secondary btn-small" to={`/policies/${p.id}`}>
                Manage
              </Link>
              {p.status === 'ACTIVE' && (
                <Link className="btn btn-primary btn-small" to={`/claims/new?policy=${p.id}`}>
                  Raise a claim
                </Link>
              )}
            </div>
          </article>
        ))}
        <Link to="/plans">Browse more plans</Link>
      </section>

      <section className="stack" aria-labelledby="claim-title">
        <h2 id="claim-title">Your claims</h2>
        {claims.isPending && <Loading />}
        {claims.isError && <ErrorPanel error={claims.error} />}
        {claims.data?.length === 0 && <div className="empty">No claims yet.</div>}
        {claims.data?.map((c) => (
          <article className="card row-between" key={c.id}>
            <span>
              <strong>{c.claimNo}</strong> · {c.hospital} · {formatINR(c.estimate)}
            </span>
            <span className="row-actions">
              <Status value={c.status} />
              <Link to={`/claims/${c.id}`}>Track</Link>
            </span>
          </article>
        ))}
      </section>
    </>
  )
}

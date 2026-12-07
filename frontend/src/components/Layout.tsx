import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { USE_MOCKS } from '../api/client'
import { useAuth } from '../auth/authState'
import { KycBadge } from './common'

const NAV = [
  { to: '/plans', label: 'Plans' },
  { to: '/ask', label: 'Ask SecureShield' },
  { to: '/advisor', label: 'Advisor' },
  { to: '/policies', label: 'My policies' },
  { to: '/claims', label: 'My claims' },
]

function AccountArea() {
  const { token, me, loadingMe, signOut } = useAuth()
  const navigate = useNavigate()
  if (!token)
    return (
      <div className="account">
        <Link to="/login" className="btn btn-nav">
          Sign in
        </Link>
        <Link to="/register" className="btn btn-nav">
          Register
        </Link>
      </div>
    )
  return (
    <div className="account">
      {loadingMe || !me ? (
        <span className="muted">Signed in</span>
      ) : (
        <Link to="/account" className="account-name">
          {me.fullName}
        </Link>
      )}
      {me && me.role === 'CUSTOMER' && <KycBadge status={me.kycStatus} />}
      <button
        type="button"
        className="btn btn-nav"
        onClick={() => {
          signOut()
          navigate('/')
        }}
      >
        Sign out
      </button>
    </div>
  )
}

export function Layout() {
  const { token } = useAuth()
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="global-nav">
        <div className="wrap global-row">
          <nav className="main-nav" aria-label="Main">
            <ul>
              {(token ? [{ to: '/account', label: 'My insurance' }, ...NAV] : NAV).map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to}>{n.label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <AccountArea />
        </div>
      </header>
      <div className="sub-nav">
        <div className="wrap sub-row">
          <Link to="/" className="logo" aria-label="SecureShield home">
            SecureShield
          </Link>
          <span className="badge badge-demo" title="All people, plans and amounts are invented for this demo.">
            Synthetic demo data
          </span>
          {USE_MOCKS && (
            <span className="badge badge-mock" title="VITE_USE_MOCKS=true: answers come from src/api/mock, not the backend.">
              Mock API
            </span>
          )}
          <Link to="/" className="btn btn-primary btn-small sub-cta">
            Get a quote
          </Link>
        </div>
      </div>
      <main id="main" className="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <p>
            <strong>SecureShield</strong> is a hackathon demo. All plans, insurers, premiums, people and policy terms are
            fictional and for exercise purposes only. They are not insurance, legal or financial advice.
          </p>
          <p className="muted">Premiums are calculated by our pricing engine, never by AI or by this page.</p>
        </div>
      </footer>
    </div>
  )
}

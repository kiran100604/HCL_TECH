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
        <Link to="/login" className="btn btn-ghost">
          Sign in
        </Link>
        <Link to="/register" className="btn btn-primary">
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
        className="btn btn-ghost"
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
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="container header-row">
          <Link to="/" className="logo" aria-label="SecureShield home">
            <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
              <path d="M16 2 4 7v8c0 7.5 5.1 13.6 12 15 6.9-1.4 12-7.5 12-15V7z" fill="currentColor" />
              <path d="m11 16 4 4 7-8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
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
          <AccountArea />
        </div>
        <nav className="container main-nav" aria-label="Main">
          <ul>
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to}>{n.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" className="container main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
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

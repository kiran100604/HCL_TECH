import type { ReactNode } from 'react'
import { Link } from 'react-router'

function Placeholder({ title, phase, children }: { title: string; phase: number; children: ReactNode }) {
  return (
    <div className="narrow">
      <h1>{title}</h1>
      <div className="card placeholder">
        <p>
          <span className="badge badge-neutral">Coming in phase {phase}</span>
        </p>
        <p>{children}</p>
        <p>
          <Link to="/plans">Browse plans</Link> · <Link to="/">Get a quick quote</Link>
        </p>
      </div>
    </div>
  )
}

export const StaffAgentsPage = () => (
  <Placeholder title="Agent actions" phase={4}>
    Agent proposals waiting for a person to decide, and actions blocked by guardrails.
  </Placeholder>
)
export function NoAccessPage() {
  return (
    <div className="narrow">
      <h1>No access</h1>
      <p>Your account does not have access to this page.</p>
      <Link to="/">Go to the home page</Link>
    </div>
  )
}

export function NotFoundPage() {
  return (
    <div className="narrow">
      <h1>Not found</h1>
      <p>We couldn’t find that page.</p>
      <Link to="/">Go to the home page</Link>
    </div>
  )
}

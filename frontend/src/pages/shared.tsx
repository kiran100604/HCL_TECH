import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import type { Role } from '../api/types'
import { useAuth } from '../auth/authState'
import { Badge, Loading } from '../components/common'
import '../journey.css'
import { label } from './labels'

/** Shows children only to the given roles. The server enforces access; this just explains it. */
export function Gate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { token, me, loadingMe } = useAuth()
  const { pathname } = useLocation()
  if (token && (loadingMe || !me)) return <Loading />
  if (!token || !me)
    return (
      <div className="page-narrow">
        <h1>Please sign in</h1>
        <p>
          <Link to={`/login?next=${encodeURIComponent(pathname)}`}>Sign in</Link> to continue, or use the{' '}
          <Link to="/demo">demo logins</Link>.
        </p>
      </div>
    )
  if (!roles.includes(me.role))
    return (
      <div className="page-narrow">
        <h1>No access</h1>
        <p>
          This page is for a different role. <Link to="/demo">Switch demo account</Link>.
        </p>
      </div>
    )
  return <>{children}</>
}

const TONES: Record<string, 'good' | 'warn' | 'bad' | 'info' | 'neutral'> = {
  ACCEPTED: 'good',
  ACTIVE: 'good',
  APPROVED: 'good',
  SUCCESS: 'good',
  RECEIVED: 'good',
  HIGH: 'good',
  REFERRED: 'warn',
  DUE: 'warn',
  DOCUMENTS_PENDING: 'warn',
  MEDIUM: 'warn',
  DECLINED: 'bad',
  REJECTED: 'bad',
  FAILED: 'bad',
  CANCELLED: 'bad',
  LOW: 'bad',
  UNDER_REVIEW: 'info',
  STARTS_LATER: 'info',
}

export function Status({ value }: { value: string }) {
  return <Badge tone={TONES[value] ?? 'neutral'}>{label(value)}</Badge>
}

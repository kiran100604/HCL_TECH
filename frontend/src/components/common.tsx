import type { ReactNode } from 'react'
import { isApiError } from '../api/client'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  )
}

export function ErrorPanel({ error, children }: { error: unknown; children?: ReactNode }) {
  const message = isApiError(error)
    ? error.message
    : 'Something went wrong. Please try again.'
  return (
    <div className="alert alert-error" role="alert">
      <span aria-hidden="true">⚠ </span>
      {message}
      {children}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'good' | 'warn' | 'info' | 'bad'; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function KycBadge({ status }: { status: 'VERIFIED' | 'PENDING' }) {
  return status === 'VERIFIED' ? (
    <Badge tone="good">
      <span aria-hidden="true">✓ </span>KYC verified
    </Badge>
  ) : (
    <Badge tone="warn">
      <span aria-hidden="true">… </span>KYC pending
    </Badge>
  )
}

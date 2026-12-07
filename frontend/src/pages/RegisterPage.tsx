import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { isApiError } from '../api/client'
import { register, verifyOtp } from '../api/endpoints'
import type { RegisterRequest } from '../api/types'
import { useAuth } from '../auth/authState'
import { useContinueJourney } from '../auth/useContinueJourney'
import { Badge, ErrorPanel, KycBadge, Loading } from '../components/common'
import { FormError, TextField } from '../components/Field'
import { Term } from '../components/Term'
import { BUSINESS_DATE } from '../lib/businessDate'
import { pendingQuoteRef, pendingSelection, quickQuoteDraft } from '../lib/session'
import { validateRegister, type FieldErrors, type RegisterFields } from '../lib/validation'

const FIELD_ORDER: (keyof RegisterFields)[] = ['fullName', 'dob', 'mobile', 'email', 'pan', 'pinCode', 'city', 'password', 'consent']

/** Invented details for demos. Mobile, email and PAN differ on every click so each account is new. */
function demoDetails() {
  const n = String(Date.now() % 100_000_000).padStart(8, '0')
  const letter = (i: number) => String.fromCharCode(65 + ((Number(n) >> (i * 4)) % 26))
  return {
    fullName: 'Aisha Sharma',
    dob: '1991-03-14',
    mobile: `91${n}`,
    email: `aisha.demo${n}@example.com`,
    pan: `${letter(0)}${letter(1)}${letter(2)}P${letter(3)}${n.slice(-4)}${letter(4)}`,
    pinCode: '411013',
    city: 'Pune',
    password: 'Demo@1234',
  }
}

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ['Account and KYC', 'Verify mobile', 'Choose plan and buy']
  return (
    <ol className="steps" aria-label="Registration progress">
      {steps.map((s, i) => (
        <li key={s} className={i + 1 === current ? 'step-current' : i + 1 < current ? 'step-done' : undefined} aria-current={i + 1 === current ? 'step' : undefined}>
          <span className="step-num" aria-hidden="true">
            {i + 1 < current ? '✓' : i + 1}
          </span>
          {s}
        </li>
      ))}
    </ol>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const draft = quickQuoteDraft.get()
  const [f, setF] = useState<RegisterFields>({
    fullName: '',
    email: '',
    mobile: draft?.mobile ?? '',
    password: '',
    dob: '',
    pan: '',
    pinCode: draft?.pin ?? '',
    city: '',
    consent: false,
  })
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: register,
    onSuccess: (res) => {
      signIn(res)
      pendingQuoteRef.set(null)
      navigate('/register/verify', { replace: true })
    },
    onError: (e) => {
      if (isApiError(e)) {
        const fe = e.fieldMap()
        setErrors(fe)
        const unknown = Object.keys(fe).filter((k) => !FIELD_ORDER.includes(k as keyof RegisterFields))
        setFormError(unknown.length ? `${e.message} ${unknown.map((k) => fe[k]).join(' ')}` : e.message)
        focusFirstError(fe)
      } else setFormError('Something went wrong. Please try again.')
    },
  })

  function set<K extends keyof RegisterFields>(key: K, value: RegisterFields[K]) {
    setF((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  function focusFirstError(errs: FieldErrors) {
    const first = FIELD_ORDER.find((k) => errs[k])
    if (first) document.getElementById(`reg-${first}`)?.focus()
  }

  function fillDemo() {
    const demo = demoDetails()
    setF((prev) => ({ ...prev, ...demo }))
    setConfirm(demo.password)
    setErrors({})
    setFormError(null)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const errs = validateRegister(f)
    if (confirm !== f.password) errs.confirm = 'The two passwords do not match.'
    setErrors(errs)
    if (Object.values(errs).some(Boolean)) {
      setFormError('Please fix the highlighted fields.')
      focusFirstError(errs)
      return
    }
    const quoteRef = pendingQuoteRef.get()
    const body: RegisterRequest = {
      fullName: f.fullName.trim(),
      email: f.email.trim(),
      mobile: f.mobile,
      password: f.password,
      dob: f.dob,
      pan: f.pan,
      pinCode: f.pinCode,
      city: f.city.trim(),
      consent: true,
      ...(quoteRef ? { quoteRef } : {}),
    }
    mutation.mutate(body)
  }

  const pending = pendingSelection.get()

  return (
    <div className="narrow">
      <Steps current={1} />
      <h1>Create your account</h1>
      <p className="lead">
        {pending ? 'Almost there: your plan choice is saved. ' : ''}
        Already registered? <Link to="/login">Sign in</Link>.
      </p>
      <form className="card form" onSubmit={submit} noValidate>
        <div className="row-actions demo-fill">
          <button type="button" className="btn btn-secondary btn-small" onClick={fillDemo}>
            Fill with demo data
          </button>
          <span className="field-hint">Made-up details. Password: Demo@1234</span>
        </div>
        <FormError message={formError} />
        <TextField
          id="reg-fullName"
          label="Full name (as on PAN)"
          autoComplete="name"
          value={f.fullName}
          onChange={(v) => set('fullName', v)}
          error={errors.fullName}
        />
        <TextField
          id="reg-dob"
          label="Date of birth"
          type="date"
          autoComplete="bday"
          max={BUSINESS_DATE}
          value={f.dob}
          onChange={(v) => set('dob', v)}
          error={errors.dob}
          hint="Why we need this: your age sets the premium, and you must be 18 or older to buy."
        />
        <TextField
          id="reg-mobile"
          label="Mobile number"
          inputMode="numeric"
          autoComplete="tel-national"
          value={f.mobile}
          onChange={(v) => set('mobile', v.replace(/\D/g, '').slice(0, 10))}
          error={errors.mobile}
          hint="Why we need this: we send a one-time code to verify it, then policy and claim updates."
        />
        <TextField
          id="reg-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={f.email}
          onChange={(v) => set('email', v)}
          error={errors.email}
        />
        <TextField
          id="reg-pan"
          label="PAN"
          autoComplete="off"
          spellCheck={false}
          maxLength={10}
          value={f.pan}
          onChange={(v) => set('pan', v.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          error={errors.pan}
          hint={
            <>
              Why we need this: <Term name="KYC">KYC</Term> rules require it. We store it encrypted and only ever show
              it masked, like ABCDE****F.
            </>
          }
        />
        <div className="grid-2">
          <TextField
            id="reg-pinCode"
            label="PIN code"
            inputMode="numeric"
            autoComplete="postal-code"
            value={f.pinCode}
            onChange={(v) => set('pinCode', v.replace(/\D/g, '').slice(0, 6))}
            error={errors.pinCode}
          />
          <TextField
            id="reg-city"
            label="City"
            autoComplete="address-level2"
            value={f.city}
            onChange={(v) => set('city', v)}
            error={errors.city}
          />
        </div>
        <div className="grid-2">
          <TextField
            id="reg-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            value={f.password}
            onChange={(v) => set('password', v)}
            error={errors.password}
            hint="At least 8 characters, with a letter and a digit."
          />
          <TextField
            id="reg-confirm"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(v) => {
              setConfirm(v)
              if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }))
            }}
            error={errors.confirm}
          />
        </div>
        <div className={`field${errors.consent ? ' field-invalid' : ''}`}>
          <label className="checkbox">
            <input
              id="reg-consent"
              type="checkbox"
              checked={f.consent}
              onChange={(e) => set('consent', e.target.checked)}
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? 'reg-consent-error' : undefined}
            />
            I agree to the terms and privacy policy, and I consent to KYC verification of my PAN.
          </label>
          {errors.consent && (
            <p className="field-error" id="reg-consent-error">
              <span aria-hidden="true">⚠ </span>
              {errors.consent}
            </p>
          )}
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
    </div>
  )
}

export function VerifyOtpPage() {
  const { token, me, loadingMe, refreshMe } = useAuth()
  const [otp, setOtp] = useState('')
  const [error, setError] = useState<string | undefined>()
  const { continueJourney, saving, error: saveError, hasPending } = useContinueJourney()

  const mutation = useMutation({
    mutationFn: verifyOtp,
    onSuccess: () => {
      setError(undefined)
      void refreshMe()
    },
    onError: (e) => {
      if (isApiError(e)) setError(e.fieldMap().otp ?? e.message)
      else setError('Something went wrong. Please try again.')
    },
  })

  if (!token) return <Navigate to="/login?next=/register/verify" replace />
  if (loadingMe || !me) return <Loading />

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code.')
      return
    }
    mutation.mutate({ otp })
  }

  return (
    <div className="narrow">
      <Steps current={me.mobileVerified ? 3 : 2} />
      <h1>{me.mobileVerified ? 'You’re all set' : 'Verify your mobile'}</h1>
      <div className="card">
        <dl className="kv">
          <div>
            <dt>Name</dt>
            <dd>{me.fullName}</dd>
          </div>
          <div>
            <dt>Mobile</dt>
            <dd>
              {me.mobileMasked}{' '}
              {me.mobileVerified ? (
                <Badge tone="good">
                  <span aria-hidden="true">✓ </span>Verified
                </Badge>
              ) : (
                <Badge tone="warn">Not verified yet</Badge>
              )}
            </dd>
          </div>
          <div>
            <dt>PAN</dt>
            <dd>{me.panMasked ?? '—'}</dd>
          </div>
          <div>
            <dt>
              <Term name="KYC">KYC status</Term>
            </dt>
            <dd>
              <KycBadge status={me.kycStatus} />
            </dd>
          </div>
        </dl>

        {!me.mobileVerified ? (
          <form onSubmit={submit} noValidate className="form">
            <TextField
              id="otp"
              label="6-digit code sent to your mobile"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(v) => {
                setOtp(v.replace(/\D/g, '').slice(0, 6))
                setError(undefined)
              }}
              error={error}
              hint={
                <>
                  <Badge tone="info">Sandbox</Badge> No SMS is sent in the demo: use <strong>123456</strong>.
                </>
              }
            />
            <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
              {mutation.isPending ? 'Checking…' : 'Verify'}
            </button>
          </form>
        ) : (
          <div className="form">
            {saveError && <ErrorPanel error={saveError} />}
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={() => void continueJourney('/plans').catch(() => undefined)}
            >
              {saving ? 'Saving your quote…' : hasPending ? 'Continue with your chosen plan' : 'Browse plans'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

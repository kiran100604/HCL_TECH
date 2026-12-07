import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { isApiError } from '../api/client'
import { login } from '../api/endpoints'
import { useAuth } from '../auth/authState'
import { useContinueJourney } from '../auth/useContinueJourney'
import { FormError, TextField } from '../components/Field'
import { safeNext } from '../lib/nav'

export function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next') ?? '/account')
  const { signIn } = useAuth()
  const { continueJourney, hasPending } = useContinueJourney()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: async (res) => {
      signIn(res)
      try {
        await continueJourney(next)
      } catch (e) {
        setError(isApiError(e) ? e.message : 'Signed in, but we could not save your quote. Please try again.')
      }
    },
    // The server's message is deliberately generic ("Invalid email/mobile or password"); show it as is.
    onError: (e) => setError(isApiError(e) ? e.message : 'Something went wrong. Please try again.'),
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!loginId.trim() || !password) {
      setError('Enter your email or mobile number and your password.')
      return
    }
    mutation.mutate({ login: loginId.trim(), password })
  }

  return (
    <div className="narrow">
      <h1>Sign in</h1>
      {hasPending && <p className="lead">Sign in to continue with the plan you chose.</p>}
      <form className="card form" onSubmit={submit} noValidate>
        <FormError message={error} />
        <TextField
          id="login-id"
          label="Email or mobile number"
          autoComplete="username"
          value={loginId}
          onChange={setLoginId}
        />
        <TextField
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <button type="submit" className="btn btn-primary btn-block" disabled={mutation.isPending}>
          {mutation.isPending ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="muted">
          New to SecureShield? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  )
}

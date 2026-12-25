import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

function getRedirectPath(from) {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from
  }

  if (
    from &&
    typeof from.pathname === 'string' &&
    from.pathname.startsWith('/') &&
    !from.pathname.startsWith('//')
  ) {
    const search = typeof from.search === 'string' ? from.search : ''
    const hash = typeof from.hash === 'string' ? from.hash : ''
    return `${from.pathname}${search}${hash}`
  }

  return '/'
}

function getSafeErrorMessage(error) {
  const code = error?.code
  const status = error?.status

  if (code === 'invalid_credentials' || status === 400) {
    return 'Invalid email or password.'
  }

  if (code === 'email_not_confirmed') {
    return 'Please verify your email address before signing in.'
  }

  if (code === 'over_request_rate_limit' || status === 429) {
    return 'Too many sign-in attempts. Please wait a moment and try again.'
  }

  return 'Unable to sign in right now. Please try again.'
}

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const navigate = useNavigate()
  const location = useLocation()

  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedEmail = email.trim()

    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.')
      return
    }

    setError('')
    setLoading(true)

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })

      if (signInError) {
        setError(getSafeErrorMessage(signInError))
        return
      }

      const redirectPath = getRedirectPath(location.state?.from)
      navigate(redirectPath, { replace: true })
    } catch {
      setError('Unable to sign in right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <h1 className="login-title">Sign In</h1>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={loading}
              required
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="login-button" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </section>
    </main>
  )
}

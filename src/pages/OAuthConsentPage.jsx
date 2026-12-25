import { useEffect, useState } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

function isSafeRedirectUrl(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return false
  }

  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function parseScopes(scope) {
  if (typeof scope !== 'string') {
    return []
  }

  return scope
    .split(/\s+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function OAuthConsentPage() {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const authorizationId = searchParams.get('authorization_id')?.trim() ?? ''
  const requestKey = user && authorizationId ? `${user.id}:${authorizationId}` : null

  const [detailsState, setDetailsState] = useState({
    key: null,
    details: null,
    error: '',
    redirecting: false,
  })
  const [submittingAction, setSubmittingAction] = useState(null)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    if (authLoading || !requestKey || !authorizationId) {
      return
    }

    let isMounted = true

    const fetchAuthorizationDetails = async () => {
      try {
        const { data, error } =
          await supabase.auth.oauth.getAuthorizationDetails(authorizationId)

        if (!isMounted) {
          return
        }

        if (error || !data) {
          setDetailsState({
            key: requestKey,
            details: null,
            error:
              'Unable to load this authorization request. It may be invalid or expired.',
            redirecting: false,
          })
          return
        }

        if ('authorization_id' in data) {
          setDetailsState({
            key: requestKey,
            details: data,
            error: '',
            redirecting: false,
          })
          return
        }

        if ('redirect_url' in data && isSafeRedirectUrl(data.redirect_url)) {
          setDetailsState({
            key: requestKey,
            details: null,
            error: '',
            redirecting: true,
          })
          window.location.assign(data.redirect_url)
          return
        }

        setDetailsState({
          key: requestKey,
          details: null,
          error: 'Received an unexpected authorization response.',
          redirecting: false,
        })
      } catch {
        if (!isMounted) {
          return
        }

        setDetailsState({
          key: requestKey,
          details: null,
          error:
            'Unable to load this authorization request right now. Please try again.',
          redirecting: false,
        })
      }
    }

    fetchAuthorizationDetails()

    return () => {
      isMounted = false
    }
  }, [authLoading, requestKey, authorizationId])

  const handleDecision = async (decision) => {
    if (!authorizationId || submittingAction) {
      return
    }

    const activeAuthorizationId =
      detailsState.details?.authorization_id || authorizationId

    setActionError('')
    setSubmittingAction(decision)

    let navigating = false

    try {
      const response =
        decision === 'approve'
          ? await supabase.auth.oauth.approveAuthorization(
              activeAuthorizationId,
              { skipBrowserRedirect: true }
            )
          : await supabase.auth.oauth.denyAuthorization(activeAuthorizationId, {
              skipBrowserRedirect: true,
            })

      if (response.error) {
        setActionError(
          decision === 'approve'
            ? 'Unable to approve this authorization request. Please try again.'
            : 'Unable to deny this authorization request. Please try again.'
        )
        return
      }

      const redirectUrl = response.data?.redirect_url

      if (!isSafeRedirectUrl(redirectUrl)) {
        setActionError(
          'Authorization completed, but a valid redirect URL was not returned.'
        )
        return
      }

      navigating = true
      window.location.assign(redirectUrl)
    } catch {
      setActionError(
        decision === 'approve'
          ? 'Unable to approve this authorization request right now. Please try again.'
          : 'Unable to deny this authorization request right now. Please try again.'
      )
    } finally {
      if (!navigating) {
        setSubmittingAction(null)
      }
    }
  }

  if (authLoading) {
    return (
      <main className="consent-page">
        <section className="consent-card">
          <p className="consent-status">Checking your session...</p>
        </section>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (!authorizationId) {
    return (
      <main className="consent-page">
        <section className="consent-card">
          <h1 className="consent-title">Authorization Error</h1>
          <p className="consent-error" role="alert">
            Missing authorization request ID.
          </p>
        </section>
      </main>
    )
  }

  const isLoadingDetails = detailsState.key !== requestKey

  if (isLoadingDetails) {
    return (
      <main className="consent-page">
        <section className="consent-card">
          <p className="consent-status">Loading authorization request...</p>
        </section>
      </main>
    )
  }

  if (detailsState.redirecting) {
    return (
      <main className="consent-page">
        <section className="consent-card">
          <p className="consent-status">Redirecting to application...</p>
        </section>
      </main>
    )
  }

  if (detailsState.error || !detailsState.details) {
    return (
      <main className="consent-page">
        <section className="consent-card">
          <h1 className="consent-title">Authorization Error</h1>
          <p className="consent-error" role="alert">
            {detailsState.error || 'Unable to load this authorization request.'}
          </p>
        </section>
      </main>
    )
  }

  const { client, scope, user: authorizedUser } = detailsState.details
  const appName = client?.name || 'Unknown application'
  const accountEmail = authorizedUser?.email || user?.email || 'Signed-in account'
  const scopes = parseScopes(scope)

  return (
    <main className="consent-page">
      <section className="consent-card">
        <h1 className="consent-title">Authorize Application</h1>
        <p className="consent-subtitle">
          <strong>{appName}</strong> is requesting access to your account.
        </p>

        <div className="consent-detail">
          <span className="consent-label">Application</span>
          <p className="consent-value">{appName}</p>
        </div>

        <div className="consent-detail">
          <span className="consent-label">Signed-in account</span>
          <p className="consent-value">{accountEmail}</p>
        </div>

        <div className="consent-detail">
          <span className="consent-label">Requested scopes</span>
          {scopes.length > 0 ? (
            <ul className="consent-scopes">
              {scopes.map((item) => (
                <li key={item} className="consent-scope-item">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="consent-value">No specific scopes requested.</p>
          )}
        </div>

        {actionError && (
          <p className="consent-error" role="alert">
            {actionError}
          </p>
        )}

        <div className="consent-actions">
          <button
            className="consent-button consent-button-deny"
            type="button"
            disabled={Boolean(submittingAction)}
            onClick={() => handleDecision('deny')}
          >
            {submittingAction === 'deny' ? 'Denying...' : 'Deny'}
          </button>
          <button
            className="consent-button consent-button-approve"
            type="button"
            disabled={Boolean(submittingAction)}
            onClick={() => handleDecision('approve')}
          >
            {submittingAction === 'approve' ? 'Approving...' : 'Approve'}
          </button>
        </div>
      </section>
    </main>
  )
}

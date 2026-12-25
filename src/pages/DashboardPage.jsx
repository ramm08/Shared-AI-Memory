import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'

const ASSISTANTS = ['ChatGPT', 'Claude', 'JARVIS (Future)']

export function DashboardPage() {
  const { session } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [testingConnection, setTestingConnection] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState('')
  const [connectionError, setConnectionError] = useState('')

  const handleTestConnection = async () => {
    setTestingConnection(true)
    setConnectionStatus('')
    setConnectionError('')

    if (!session) {
      setConnectionError('Unable to verify the database connection right now.')
      setTestingConnection(false)
      return
    }

    try {
      const { count, error } = await supabase
        .from('shared_projects')
        .select('*', { count: 'exact', head: true })

      if (error || typeof count !== 'number') {
        setConnectionError('Unable to verify the database connection right now.')
        return
      }

      if (count === 0) {
        setConnectionStatus('No visible records.')
        return
      }

      const label = count === 1 ? 'visible record' : 'visible records'
      setConnectionStatus(`Connected — ${count} ${label}.`)
    } catch {
      setConnectionError('Unable to verify the database connection right now.')
    } finally {
      setTestingConnection(false)
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    setStatusMessage('')
    setErrorMessage('')

    try {
      const { error } = await supabase.auth.signOut()

      if (error) {
        setErrorMessage('Unable to sign out right now. Please try again.')
        return
      }

      setStatusMessage('You have been signed out.')
    } catch {
      setErrorMessage('Unable to sign out right now. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-card">
        <header className="dashboard-header">
          <h1 className="dashboard-title">Shared AI Memory</h1>
          <p className="dashboard-description">
            A common knowledge base where ChatGPT, Claude, and future JARVIS
            can access your shared context and notes.
          </p>
        </header>

        <section className="dashboard-section" aria-label="Connected assistants">
          <h2 className="dashboard-subtitle">Assistants</h2>
          <ul className="assistant-list">
            {ASSISTANTS.map((assistant) => (
              <li key={assistant} className="assistant-label">
                {assistant}
              </li>
            ))}
          </ul>
        </section>

        <section className="dashboard-section" aria-label="Database connection test">
          <h2 className="dashboard-subtitle">Connection Test</h2>

          {connectionStatus && (
            <p className="dashboard-status" role="status">
              {connectionStatus}
            </p>
          )}

          {connectionError && (
            <p className="dashboard-error" role="alert">
              {connectionError}
            </p>
          )}

          <button
            className="connection-test-button"
            type="button"
            onClick={handleTestConnection}
            disabled={testingConnection || signingOut}
          >
            {testingConnection ? 'Testing...' : 'Test Database Connection'}
          </button>
        </section>

        {statusMessage && (
          <p className="dashboard-status" role="status">
            {statusMessage}
          </p>
        )}

        {errorMessage && (
          <p className="dashboard-error" role="alert">
            {errorMessage}
          </p>
        )}

        <div className="dashboard-actions">
          <button
            className="signout-button"
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </section>
    </main>
  )
}

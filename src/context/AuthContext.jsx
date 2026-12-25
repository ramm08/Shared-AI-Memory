import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true
    let authEventReceived = false

    const applySession = (nextSession) => {
      setSession(nextSession ?? null)
      setUser(nextSession?.user ?? null)
    }

    const initializeAuth = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()

        if (!isMounted || authEventReceived) {
          return
        }

        if (error) {
          console.error('Authentication session retrieval failed.')
          applySession(null)
          return
        }

        applySession(data?.session ?? null)
      } catch {
        if (!isMounted || authEventReceived) {
          return
        }

        console.error('Authentication session initialization failed.')
        applySession(null)
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    initializeAuth()

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!isMounted) {
          return
        }

        authEventReceived = true
        applySession(nextSession)
        setLoading(false)
      }
    )

    return () => {
      isMounted = false
      authListener?.subscription?.unsubscribe()
    }
  }, [])

  const value = useMemo(
    () => ({ session, user, loading }),
    [session, user, loading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)

  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }

  return context
}

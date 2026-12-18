
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback
} from 'react'

import {
  isSupabaseConfigured,
  supabase
} from './supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState(null)

  const loadProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null)
      setProfileError(null)
      return null
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, role, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      console.error('Modz 4 U profile loading error:', error)
      setProfile(null)
      setProfileError(error.message)
      return null
    }

    if (!data) {
      console.error('No profile found for signed-in user:', userId)
      setProfile(null)
      setProfileError('Your profile could not be found.')
      return null
    }

    console.log('Modz 4 U profile loaded:', {
      id: data.id,
      role: data.role
    })

    setProfile(data)
    setProfileError(null)

    return data
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false)
      return
    }

    let active = true

    async function initialize() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Session loading error:', error)
      }

      if (!active) return

      const currentSession = data?.session ?? null
      setSession(currentSession)

      if (currentSession?.user) {
        await loadProfile(currentSession.user.id)
      } else {
        setProfile(null)
      }

      if (active) setLoading(false)
    }

    initialize()

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return

      setSession(nextSession)
      setLoading(true)

      if (nextSession?.user) {
        Promise.resolve().then(async () => {
          if (!active) return

          await loadProfile(nextSession.user.id)

          if (active) setLoading(false)
        })
      } else {
        setProfile(null)
        setProfileError(null)
        setLoading(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  async function signOut() {
    if (!supabase) return

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out error:', error)
      throw error
    }
  }

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return null
    return loadProfile(session.user.id)
  }, [session, loadProfile])

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        profileError,
        signOut,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}

import { createContext, useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  AUTH_TOKEN_CLEARED_EVENT,
  AUTH_TOKEN_KEY,
  api,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  type AuthUser,
  type TokenResponse,
} from '@/lib/api'

export interface AuthContextType {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isInitializing: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  signup: (name: string, email: string, password: string) => Promise<AuthUser>
  logout: () => void
}

// eslint-disable-next-line react-refresh/only-export-components -- context + provider intentionally co-located
export const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(() => getAccessToken())
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isInitializing, setIsInitializing] = useState<boolean>(() => getAccessToken() !== null)

  useEffect(() => {
    const onTokenCleared = () => {
      setTokenState(null)
      setUser(null)
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === AUTH_TOKEN_KEY) {
        const nextToken = getAccessToken()
        setTokenState(nextToken)
        if (!nextToken) setUser(null)
      }
    }
    window.addEventListener(AUTH_TOKEN_CLEARED_EVENT, onTokenCleared)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(AUTH_TOKEN_CLEARED_EVENT, onTokenCleared)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setUser(null)
      setIsInitializing(false)
      return
    }

    let cancelled = false
    setIsInitializing(true)
    api.auth
      .me()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setIsInitializing(false)
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const applySession = useCallback((data: TokenResponse) => {
    setAccessToken(data.access_token)
    setTokenState(data.access_token)
    setUser(data.user)
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api.auth.login({ email, password })
      applySession(data)
      return data.user
    },
    [applySession]
  )

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await api.auth.signup({ name, email, password })
      applySession(data)
      return data.user
    },
    [applySession]
  )

  const logout = useCallback(() => {
    clearAccessToken()
    setTokenState(null)
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: token !== null && user !== null,
        isInitializing,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import axios from 'axios'
import { apiClient } from '../lib/api'

export type UserRole = 'ADMIN' | 'DEALER' | 'CUSTOMER'
export type DealerStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'SUSPENDED'

export interface AuthUser {
  id: string
  fullName: string
  email: string
  phone: string
  role: UserRole
  dealerStatus?: DealerStatus
  businessName?: string
  businessAddress?: string
  gstin?: string
}

export interface RegistrationDetails {
  fullName: string
  email: string
  phone: string
  password: string
  role: 'CUSTOMER' | 'DEALER'
  businessName?: string
  businessAddress?: string
  gstin?: string
}

export type ProfileUpdate = Pick<AuthUser, 'fullName' | 'email' | 'phone'> & Partial<Pick<AuthUser, 'businessName' | 'businessAddress' | 'gstin'>>

interface BackendUser {
  id: string
  name: string
  email: string
  phone: string
  role: UserRole
  status: 'ACTIVE' | 'PENDING_APPROVAL' | 'REJECTED' | 'SUSPENDED'
  businessName?: string | null
  businessAddress?: string | null
  gstin?: string | null
}

interface ApiEnvelope<T> {
  success: boolean
  message?: string
  data: T
}

interface AuthContextValue {
  user: AuthUser | null
  users: AuthUser[]
  loading: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  register: (details: RegistrationDetails) => Promise<AuthUser>
  logout: () => Promise<void>
  updateDealerStatus: (userId: string, status: DealerStatus) => void
  updateProfile: (userId: string, profile: ProfileUpdate) => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function mapUser(user: BackendUser): AuthUser {
  return {
    id: user.id,
    fullName: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    ...(user.role === 'DEALER' && {
      dealerStatus: user.status === 'ACTIVE' ? 'APPROVED' : user.status === 'PENDING_APPROVAL' ? 'PENDING' : user.status,
      businessName: user.businessName ?? undefined,
      businessAddress: user.businessAddress ?? undefined,
      gstin: user.gstin ?? undefined,
    }),
  }
}

export function getApiError(error: unknown, fallback: string): { message: string; code?: string; fields?: Record<string, string> } {
  if (!axios.isAxiosError<ApiEnvelope<unknown> & { code?: string; errors?: Record<string, string> }>(error)) return { message: fallback }
  const body = error.response?.data
  return {
    message: body?.message ?? fallback,
    code: body?.code,
    fields: body?.errors,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const clearUser = useCallback(() => setUser(null), [])

  useEffect(() => {
    let active = true
    localStorage.removeItem('autovolt-demo-session')
    localStorage.removeItem('autovolt-demo-users')
    apiClient.get<ApiEnvelope<{ user: BackendUser }>>('/auth/me').then(({ data }) => {
      if (active) setUser(mapUser(data.data.user))
    }).catch(() => {
      if (active) setUser(null)
    }).finally(() => {
      if (active) setLoading(false)
    })
    const onSessionExpired = () => clearUser()
    window.addEventListener('autovolt:session-expired', onSessionExpired)
    return () => {
      active = false
      window.removeEventListener('autovolt:session-expired', onSessionExpired)
    }
  }, [clearUser])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await apiClient.post<ApiEnvelope<{ user: BackendUser; accessToken: string }>>('/auth/login', { email, password })
    const authenticatedUser = mapUser(data.data.user)
    setUser(authenticatedUser)
    return authenticatedUser
  }, [])

  const register = useCallback(async (details: RegistrationDetails) => {
    const { data } = await apiClient.post<ApiEnvelope<{ user: BackendUser }>>('/auth/register', {
      name: details.fullName,
      email: details.email,
      phone: details.phone,
      password: details.password,
      role: details.role,
      ...(details.role === 'DEALER' && {
        businessName: details.businessName,
        businessAddress: details.businessAddress,
        gstin: details.gstin,
      }),
    })
    return mapUser(data.data.user)
  }, [])

  const logout = useCallback(async () => {
    setUser(null)
    try {
      await apiClient.post('/auth/logout')
    } catch {
      // Local UI state is cleared even if the API is unavailable.
    }
  }, [])

  function updateDealerStatus(userId: string, status: DealerStatus) {
    setUser((current) => current?.id === userId ? { ...current, dealerStatus: status } : current)
  }

  function updateProfile(userId: string, profile: ProfileUpdate) {
    setUser((current) => current?.id === userId ? { ...current, ...profile } : current)
  }

  const value = useMemo(() => ({ user, users: user ? [user] : [], loading, login, register, logout, updateDealerStatus, updateProfile }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

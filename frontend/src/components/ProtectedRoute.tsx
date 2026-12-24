import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { UserRole } from '../context/AuthContext'
import { useAuth } from '../context/AuthContext'

export function ProtectedRoute({ roles, dealerStatus, allowPendingConfirmation = false }: { roles?: UserRole[]; dealerStatus?: 'APPROVED' | 'PENDING'; allowPendingConfirmation?: boolean }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <main className="grid min-h-screen place-items-center text-sm font-semibold text-slate-500" data-testid="auth-loading">Checking your session…</main>
  const pendingConfirmation = (location.state as { pendingUser?: unknown } | null)?.pendingUser
  if (!user && allowPendingConfirmation && pendingConfirmation) return <Outlet />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  if (user.role === 'DEALER' && dealerStatus && user.dealerStatus !== dealerStatus) {
    const destination = user.dealerStatus === 'APPROVED' ? '/dealer/dashboard' : user.dealerStatus === 'PENDING' ? '/dealer/pending-approval' : '/dealer/account-status'
    return <Navigate to={destination} replace />
  }
  return <Outlet />
}

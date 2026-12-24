import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, type Location } from 'react-router-dom'
import { FormField } from '../components/FormField'
import { PasswordField } from '../components/PasswordField'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { getApiError, useAuth, type AuthUser } from '../context/AuthContext'

function destinationFor(user: AuthUser) {
  if (user.role === 'ADMIN') return '/admin/dashboard'
  if (user.role === 'DEALER') return user.dealerStatus === 'APPROVED' ? '/dealer/dashboard' : user.dealerStatus === 'PENDING' ? '/dealer/pending-approval' : '/dealer/account-status'
  return '/'
}

export function LoginPage() {
  const { login, user, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <main className="grid min-h-screen place-items-center text-sm font-semibold text-slate-500" data-testid="auth-loading">Checking your session…</main>
  if (user) return <Navigate to={destinationFor(user)} replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const account = await login(email, password)
      const intended = (location.state as { from?: Location } | null)?.from
      navigate(intended?.pathname ?? destinationFor(account), { replace: true })
    } catch (requestError: unknown) {
      const apiError = getApiError(requestError, 'Unable to sign in. Please try again.')
      if (apiError.code === 'DEALER_PENDING_APPROVAL') {
        navigate('/dealer/pending-approval', { replace: true, state: { pendingUser: { email: email.trim() } } })
      } else {
        setError(apiError.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const registrationMessage = (location.state as { registrationSuccess?: string } | null)?.registrationSuccess

  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10"><div className="mx-auto max-w-xl">
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Welcome back</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#17283d]">Sign in to AutoVolt</h1><p className="mt-2 text-sm text-slate-500">Access your AutoVolt account and continue where you left off.</p>
      {registrationMessage && <p role="status" data-testid="login-registration-success" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{registrationMessage}</p>}
      <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
        <FormField label="Email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => { setEmail(event.target.value); setError('') }} testId="login-email" />
        <PasswordField label="Password" name="password" autoComplete="current-password" required value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} testId="login-password" />
        {error && <p role="alert" data-testid="login-error" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
        <button type="submit" data-testid="login-submit" disabled={submitting} className="min-h-12 w-full rounded-full bg-[#17283d] px-5 text-sm font-extrabold text-white transition hover:bg-[#f16a3b] disabled:cursor-wait disabled:opacity-60">{submitting ? 'Signing in…' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">New to AutoVolt? <Link to="/register" className="font-bold text-[#f16a3b] hover:text-[#d75024]">Create an account</Link></p>
    </section>
  </div></main><SiteFooter /></div>
}

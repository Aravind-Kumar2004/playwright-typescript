import { Link, useLocation } from 'react-router-dom'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { useAuth, type UserRole } from '../context/AuthContext'

export function RoleDashboardPage({ role, title, message }: { role: UserRole; title: string; message: string }) {
  const { user } = useAuth()
  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10"><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">{role} account</p><h1 className="mt-2 text-4xl font-extrabold tracking-tight text-[#17283d]">{title}</h1><section data-testid="role-dashboard" className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><h2 className="text-xl font-extrabold text-[#17283d]">Welcome, {user?.fullName}</h2><p className="mt-2 text-slate-600">{message}</p><div className="mt-5 grid gap-3 text-sm text-slate-600 sm:grid-cols-2"><p><span className="font-bold text-[#17283d]">Email:</span> {user?.email}</p><p><span className="font-bold text-[#17283d]">Role:</span> {user?.role}</p>{user?.businessName && <p><span className="font-bold text-[#17283d]">Business:</span> {user.businessName}</p>}</div><Link to="/products" className="mt-7 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b]">Browse catalogue</Link></section></main><SiteFooter /></div>
}

export function DealerPendingPage() {
  const { user } = useAuth()
  const location = useLocation()
  const pendingUser = (location.state as { pendingUser?: { fullName?: string; email?: string; businessName?: string }; registrationComplete?: boolean } | null)?.pendingUser
  const name = user?.fullName ?? pendingUser?.fullName
  const email = user?.email ?? pendingUser?.email
  const businessName = user?.businessName ?? pendingUser?.businessName
  const registrationComplete = Boolean((location.state as { registrationComplete?: boolean } | null)?.registrationComplete)
  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-3xl px-5 py-16 sm:px-8"><section data-testid="dealer-pending-approval" className="rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm sm:p-10"><div className="mx-auto grid size-14 place-items-center rounded-full bg-amber-50 text-amber-600"><span className="text-2xl">…</span></div><h1 className="mt-5 text-3xl font-extrabold text-[#17283d]">Dealer approval pending</h1><p className="mt-3 leading-7 text-slate-600">{registrationComplete ? 'Your dealer application was submitted successfully.' : 'Your dealer account is awaiting admin approval.'} {name ? `Thanks, ${name}.` : ''} An AutoVolt administrator must approve the account before dealer purchasing is available.</p>{email && <p className="mt-3 text-sm text-slate-500">Account: <span className="font-bold text-[#17283d]">{email}</span></p>}{businessName && <p className="mt-2 text-sm text-slate-500">Business: <span className="font-bold text-[#17283d]">{businessName}</span></p>}<Link to="/" className="mt-7 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-6 text-sm font-bold text-white hover:bg-[#f16a3b]">Return home</Link></section></main><SiteFooter /></div>
}

export function DealerAccountStatusPage() {
  const { user } = useAuth()
  const statusText = user?.dealerStatus === 'SUSPENDED' ? 'suspended' : 'rejected'
  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-3xl px-5 py-16 sm:px-8"><section data-testid="dealer-account-status" className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm"><h1 className="text-3xl font-extrabold text-[#17283d]">Dealer account {statusText}</h1><p className="mt-3 text-slate-600">Please contact AutoVolt for more information about this account status.</p><Link to="/" className="mt-7 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-6 text-sm font-bold text-white">Return home</Link></section></main><SiteFooter /></div>
}

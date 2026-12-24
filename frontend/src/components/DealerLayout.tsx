import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { NotificationBell } from './NotificationBell'

const dealerLinks = [
  { label: 'Dashboard', to: '/dealer/dashboard', glyph: '⌂' },
  { label: 'Products', to: '/dealer/products', glyph: '▦' },
  { label: 'My Cart', to: '/dealer/cart', glyph: '▣' },
  { label: 'My Orders', to: '/dealer/orders', glyph: '▤' },
  { label: 'Notifications', to: '/dealer/notifications', glyph: '◉' },
  { label: 'My Profile', to: '/dealer/profile', glyph: '♙' },
]

export function DealerLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  function signOut() {
    logout()
    navigate('/login', { replace: true })
  }
  return <div className="min-h-screen bg-[#f6f8fb] lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
    <aside className="bg-[#17283d] px-5 py-5 text-white lg:min-h-screen lg:px-4 lg:py-7">
      <div className="flex items-center justify-between lg:block"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#f16a3b] text-xl font-black">A</span><span><span className="block text-lg font-extrabold">AutoVolt</span><span className="block text-[0.62rem] font-bold tracking-[0.18em] text-slate-300">DEALER PORTAL</span></span></div><button type="button" data-testid="dealer-mobile-logout" onClick={signOut} className="rounded-full border border-white/20 px-3 py-2 text-xs font-bold lg:hidden">Logout</button></div>
      <nav aria-label="Dealer navigation" className="mt-6 flex gap-2 overflow-x-auto pb-1 lg:mt-10 lg:flex-col lg:overflow-visible">{dealerLinks.map((link) => <NavLink key={link.to} to={link.to} end className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`} data-testid={`dealer-nav-${link.label.toLowerCase().replaceAll(' ', '-')}`}><span aria-hidden="true" className="grid size-5 place-items-center text-lg">{link.glyph}</span>{link.label}</NavLink>)}</nav>
      <div className="mt-8 hidden border-t border-white/10 pt-5 lg:block"><p className="truncate text-sm font-bold">{user?.fullName}</p><p className="mt-1 truncate text-xs text-slate-400">{user?.businessName}</p><button type="button" data-testid="dealer-logout" onClick={signOut} className="mt-5 w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white">↪ Logout</button></div>
    </aside>
    <div className="min-w-0"><header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-8"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Wholesale account</p><p className="mt-0.5 text-sm font-extrabold text-[#17283d]">{user?.businessName || 'Dealer workspace'}</p></div><div className="flex items-center gap-3"><NotificationBell key={user?.id} pagePath="/dealer/notifications" testId="dealer-notifications" /><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">Approved dealer</span></div></header><main className="mx-auto max-w-[90rem] p-5 sm:p-8"><Outlet /></main></div>
  </div>
}

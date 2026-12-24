import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { NotificationBell } from './NotificationBell'

const links = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: '⌂' },
  { label: 'Products', to: '/admin/products', icon: '▦' },
  { label: 'Inventory', to: '/admin/inventory', icon: '▤' },
  { label: 'Dealers', to: '/admin/dealers', icon: '♧' },
  { label: 'Customers', to: '/admin/customers', icon: '♙' },
  { label: 'Orders', to: '/admin/orders', icon: '▣' },
  { label: 'Notifications', to: '/admin/notifications', icon: '◉' },
]

export function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return <div className="min-h-screen bg-[#f6f8fb] lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
    <aside className="bg-[#17283d] px-5 py-5 text-white lg:min-h-screen lg:px-4 lg:py-7">
      <div className="flex items-center justify-between lg:block"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-[#f16a3b] text-xl font-black">A</span><span><span className="block text-lg font-extrabold">AutoVolt</span><span className="block text-[0.62rem] font-bold tracking-[0.18em] text-slate-300">ADMIN CONSOLE</span></span></div><button type="button" data-testid="admin-mobile-logout" onClick={handleLogout} className="rounded-full border border-white/20 px-3 py-2 text-xs font-bold lg:hidden">Log out</button></div>
      <nav aria-label="Admin navigation" className="mt-6 flex gap-2 overflow-x-auto pb-1 lg:mt-10 lg:flex-col lg:overflow-visible">{links.map((link) => <NavLink key={link.to} to={link.to} end className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`} data-testid={`admin-nav-${link.label.toLowerCase()}`}><span aria-hidden="true" className="grid size-5 place-items-center text-lg">{link.icon}</span>{link.label}</NavLink>)}</nav>
      <div className="mt-8 hidden border-t border-white/10 pt-5 lg:block"><p className="truncate text-sm font-bold">{user?.fullName}</p><p className="mt-1 text-xs text-slate-400">{user?.email}</p><button type="button" data-testid="admin-logout" onClick={handleLogout} className="mt-5 w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white">↪ Log out</button></div>
    </aside>
    <div className="min-w-0"><header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-8"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">AutoVolt management</p><p className="mt-0.5 text-sm font-extrabold text-[#17283d]">Admin workspace</p></div><div className="flex items-center gap-3"><NotificationBell key={user?.id} pagePath="/admin/notifications" testId="admin-notifications" /><span className="hidden rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#f16a3b] sm:inline-flex">Admin</span></div></header><main className="mx-auto max-w-[90rem] p-5 sm:p-8"><Outlet /></main></div>
  </div>
}

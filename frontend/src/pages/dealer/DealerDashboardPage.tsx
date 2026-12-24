import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAdminData } from '../../context/AdminDataContext'
import { useAuth } from '../../context/AuthContext'

const money = (value: number) => `₹${value.toLocaleString('en-IN')}`

export function DealerDashboardPage() {
  const { orders, refreshOrders } = useAdminData()
  const { user } = useAuth()
  useEffect(() => { refreshOrders() }, [])
  const dealerOrders = orders.filter((order) => order.customerRole === 'DEALER' && order.customerId === user?.id)
  const completed = dealerOrders.filter((order) => order.status === 'Delivered')
  const pending = dealerOrders.filter((order) => order.status === 'Pending')
  const totalPurchase = dealerOrders.filter((order) => order.status !== 'Cancelled').reduce((sum, order) => sum + order.total, 0)
  const recent = [...dealerOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  const stats = [
    { label: 'Total orders', value: dealerOrders.length, color: 'bg-blue-50 text-blue-600' },
    { label: 'Pending orders', value: pending.length, color: 'bg-amber-50 text-amber-600' },
    { label: 'Completed orders', value: completed.length, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Total purchase amount', value: money(totalPurchase), color: 'bg-orange-50 text-[#f16a3b]' },
  ]
  return <div data-testid="dealer-dashboard-page"><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#f16a3b]">Wholesale account</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Dealer dashboard</h1><p className="mt-2 text-sm text-slate-500">Welcome back, {user?.fullName}. Here is your account activity.</p>
    <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <div key={stat.label} data-testid={`dealer-stat-${stat.label.toLowerCase().replaceAll(' ', '-')}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className={`grid size-10 place-items-center rounded-xl text-lg font-black ${stat.color}`}>↗</div><p className="mt-4 text-sm font-semibold text-slate-500">{stat.label}</p><p className="mt-1 text-2xl font-extrabold text-[#17283d]">{stat.value}</p></div>)}</section>
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="font-extrabold text-[#17283d]">Recent orders</h2><p className="mt-1 text-xs text-slate-400">Your latest wholesale purchases</p></div><Link to="/dealer/orders" className="text-xs font-bold text-[#f16a3b]">View all orders</Link></div>
      {recent.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-400"><tr><th className="py-3">Order number</th><th>Date</th><th>Total</th><th>Status</th></tr></thead><tbody>{recent.map((order) => <tr key={order.orderNumber} data-testid="dealer-recent-order" className="border-t border-slate-100"><td className="py-3 font-bold text-[#17283d]">{order.orderNumber}</td><td className="text-slate-500">{new Date(order.createdAt).toLocaleDateString('en-IN')}</td><td className="font-semibold">{money(order.total)}</td><td><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{order.status}</span></td></tr>)}</tbody></table></div> : <p data-testid="dealer-no-orders" className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">You have not placed any orders yet. <Link to="/dealer/products" className="font-bold text-[#f16a3b]">Browse wholesale products</Link></p>}
    </section>
  </div>
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdminData } from '../../context/AdminDataContext'
import { useAuth } from '../../context/AuthContext'
import type { OrderStatus } from '../../data/orders'
import { fetchLowStock, inventoryErrorMessage, type LowStockResult } from '../../lib/inventory'

const money = (amount: number) => `₹${amount.toLocaleString('en-IN')}`
const statuses: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']

export function AdminDashboardPage() {
  const { products, orders, refreshOrders } = useAdminData()
  const { users } = useAuth()
  const [inventoryLowStock, setInventoryLowStock] = useState<LowStockResult | null>(null)
  const [inventoryError, setInventoryError] = useState('')
  const [inventoryLoading, setInventoryLoading] = useState(true)
  useEffect(() => { refreshOrders() }, [])
  useEffect(() => {
    let active = true
    fetchLowStock().then((result) => {
      if (active) setInventoryLowStock(result)
    }).catch((error: unknown) => {
      if (active) setInventoryError(inventoryErrorMessage(error, 'Low-stock information could not be loaded.'))
    }).finally(() => {
      if (active) setInventoryLoading(false)
    })
    return () => { active = false }
  }, [])

  const dealers = users.filter((user) => user.role === 'DEALER')
  const customers = users.filter((user) => user.role === 'CUSTOMER')
  const recentOrders = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  const lowStock = inventoryLowStock?.inventory.filter((item) => item.product.isActive) ?? []

  const stats = [
    { label: 'Total products', value: products.length, to: '/admin/products', color: 'bg-orange-50 text-[#f16a3b]' },
    { label: 'Total orders', value: orders.length, to: '/admin/orders', color: 'bg-blue-50 text-blue-600' },
    { label: 'Total dealers', value: dealers.length, to: '/admin/dealers', color: 'bg-purple-50 text-purple-600' },
    { label: 'Total customers', value: customers.length, to: '/admin/customers', color: 'bg-emerald-50 text-emerald-600' },
  ]

  return <div data-testid="admin-dashboard-page"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#f16a3b]">Overview</p><h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#17283d]">Dashboard</h1><p className="mt-2 text-sm text-slate-500">A snapshot of AutoVolt operations.</p></div><span className="text-xs font-semibold text-slate-400">Demo data · stored in this browser</span></div>
    <section aria-label="Business totals" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map((stat) => <Link key={stat.label} to={stat.to} data-testid={`dashboard-stat-${stat.label.toLowerCase().replaceAll(' ', '-')}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className={`grid size-10 place-items-center rounded-xl text-lg font-black ${stat.color}`}>↗</div><p className="mt-4 text-sm font-semibold text-slate-500">{stat.label}</p><p className="mt-1 text-3xl font-extrabold text-[#17283d]">{stat.value}</p></Link>)}</section>
    <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="font-extrabold text-[#17283d]">Recent orders</h2><p className="mt-1 text-xs text-slate-400">Latest orders placed</p></div><Link to="/admin/orders" className="text-xs font-bold text-[#f16a3b]">View all</Link></div>
        {recentOrders.length ? <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-400"><tr><th className="py-3">Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.orderNumber} data-testid="recent-order-row" className="border-t border-slate-100"><td className="py-3 font-bold text-[#17283d]">{order.orderNumber}</td><td className="text-slate-600">{order.deliveryAddress.fullName}</td><td className="font-semibold">{money(order.total)}</td><td><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{order.status}</span></td></tr>)}</tbody></table></div> : <p data-testid="no-recent-orders" className="mt-6 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No orders have been placed yet.</p>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="font-extrabold text-[#17283d]">Low stock</h2><p className="mt-1 text-xs text-slate-400">{inventoryLowStock ? `${inventoryLowStock.threshold - 1} units or fewer` : 'Five units or fewer'}</p></div><Link to="/admin/inventory" className="text-xs font-bold text-[#f16a3b]">Manage</Link></div>{inventoryLoading ? <p role="status" className="mt-6 text-sm text-slate-500">Loading inventory…</p> : inventoryError ? <div role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800"><p>{inventoryError}</p><button type="button" className="mt-2 font-bold underline" onClick={() => { setInventoryLoading(true); setInventoryError(''); fetchLowStock().then(setInventoryLowStock).catch((error: unknown) => setInventoryError(inventoryErrorMessage(error, 'Low-stock information could not be loaded.'))).finally(() => setInventoryLoading(false)) }}>Retry</button></div> : lowStock.length ? <ul className="mt-4 divide-y divide-slate-100">{lowStock.map((item) => <li key={item.productId} data-testid="low-stock-product" className="flex items-center justify-between gap-3 py-3"><span className="text-sm font-semibold text-[#17283d]">{item.product.name}</span><span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-extrabold text-red-600">{item.quantity} left</span></li>)}</ul> : <p className="mt-6 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">No low-stock products.</p>}</section>
    </div>
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-[#17283d]">Order status summary</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">{statuses.map((status) => <div key={status} data-testid={`status-summary-${status.toLowerCase()}`} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-500">{status}</p><p className="mt-1 text-xl font-extrabold text-[#17283d]">{orders.filter((order) => order.status === status).length}</p></div>)}</div></section>
  </div>
}

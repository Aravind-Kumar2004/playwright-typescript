import { Link } from 'react-router-dom'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { OrderHistoryPanel } from '../components/OrderHistoryPanel'

export function OrdersPage() {
  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
    <Link to="/products" className="text-sm font-bold text-slate-500 transition hover:text-[#f16a3b]">← Continue shopping</Link>
    <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Purchase history</p><h1 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[#17283d] sm:text-5xl">My Orders</h1><p className="mt-3 text-sm text-slate-500">Your customer orders and their latest status.</p>
    <OrderHistoryPanel testId="customer-orders-page" emptyTestId="customer-orders-empty" detailsTestId="customer-order-details" emptyMessage="You have not placed any orders yet." orderLabel="Order history" />
  </main><SiteFooter /></div>
}

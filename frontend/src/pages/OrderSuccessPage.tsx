import { Link, Navigate, useLocation } from 'react-router-dom'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { findOrder, type SampleOrder } from '../data/orders'
import { useAuth } from '../context/AuthContext'

const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`

export function OrderSuccessPage() {
  const location = useLocation()
  const { user } = useAuth()
  const locationState = location.state as { orderNumber?: string; order?: SampleOrder } | null
  const orderNumber = locationState?.orderNumber ?? new URLSearchParams(location.search).get('order') ?? ''
  let sessionOrder: SampleOrder | undefined
  try {
    const raw = sessionStorage.getItem('autovolt-last-order')
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed === 'object' && parsed !== null && 'orderNumber' in parsed && parsed.orderNumber === orderNumber) {
        sessionOrder = parsed as SampleOrder
      }
    }
  } catch {
    sessionOrder = undefined
  }
  const savedOrder: SampleOrder | undefined = locationState?.order ?? sessionOrder ?? (orderNumber ? findOrder(orderNumber) : undefined)
  const order: SampleOrder | undefined = user?.role === 'DEALER' && savedOrder?.customerId !== user.id ? undefined : savedOrder
  const continuePath = order?.customerRole === 'DEALER' ? '/dealer/products' : '/products'

  if (user?.role === 'DEALER' && user.dealerStatus !== 'APPROVED') return <Navigate to={user.dealerStatus === 'PENDING' ? '/dealer/pending-approval' : '/dealer/account-status'} replace />

  return (
    <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
      {order ? <>
        <section data-testid="order-confirmation" className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-8"><path d="m5 12 4.5 4.5L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
          <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Order placed</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#17283d] sm:text-4xl">Thank you, {order.deliveryAddress.fullName}!</h1>
          <p className="mt-3 text-slate-600">Your order is confirmed and will be prepared for delivery.</p>
          <div className="mt-6 inline-flex flex-col rounded-2xl bg-slate-50 px-6 py-3"><span className="text-xs font-bold uppercase tracking-wider text-slate-400">Order number</span><span data-testid="order-number" className="mt-1 font-extrabold text-[#17283d]">{order.orderNumber}</span></div>
          <div className="mt-5"><span className="rounded-full bg-amber-50 px-4 py-2 text-sm font-bold text-amber-700">Status: <span data-testid="order-status">{order.status}</span></span></div>
        </section>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section className="rounded-3xl border border-slate-200 bg-white p-6"><h2 className="font-extrabold text-[#17283d]">Items purchased</h2><div className="mt-4 divide-y divide-slate-100">{order.items.map((item) => <div key={item.product.id} data-testid={`ordered-item-${item.product.id}`} className="flex justify-between gap-3 py-3 text-sm"><span className="font-semibold text-slate-600">{item.product.name} × {item.quantity}</span><span className="font-bold text-[#17283d]">{formatPrice((item.unitPrice ?? item.product.retailPrice) * item.quantity)}</span></div>)}</div><div className="mt-3 flex justify-between border-t border-slate-100 pt-4 font-extrabold text-[#17283d]"><span>Total</span><span data-testid="order-total">{formatPrice(order.total)}</span></div><p className="mt-3 text-sm text-slate-500">Payment: <span data-testid="order-payment" className="font-bold text-[#17283d]">{order.paymentMethod}</span></p><p data-testid="confirmation-payment-status" className="mt-1 text-sm text-slate-500">Payment status: <span className="font-bold text-[#17283d]">{order.paymentStatus ?? 'PENDING'}</span></p></section>
          <section className="rounded-3xl border border-slate-200 bg-white p-6"><h2 className="font-extrabold text-[#17283d]">Delivery address</h2><address data-testid="order-address" className="mt-4 not-italic text-sm leading-6 text-slate-600"><span className="font-bold text-[#17283d]">{order.deliveryAddress.fullName}</span><br />{order.deliveryAddress.address}<br />{order.deliveryAddress.city}, {order.deliveryAddress.district}<br />{order.deliveryAddress.state} – {order.deliveryAddress.pinCode}<br />Phone: {order.deliveryAddress.phone}<br />{order.deliveryAddress.email}</address></section>
        </div>
        <div className="mt-7 text-center"><Link to={continuePath} data-testid="continue-shopping-after-order" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#17283d] px-7 text-sm font-bold text-white transition hover:bg-[#f16a3b]">Continue Shopping</Link></div>
      </> : <section data-testid="order-not-found" className="rounded-3xl border border-slate-200 bg-white p-10 text-center"><h1 className="text-2xl font-extrabold text-[#17283d]">Order details unavailable</h1><p className="mt-2 text-slate-500">Place an order to see its confirmation here.</p><Link to="/products" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-6 text-sm font-bold text-white">Continue Shopping</Link></section>}
    </main><SiteFooter /></div>
  )
}

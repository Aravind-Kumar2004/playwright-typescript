import type { ApiOrder } from '../lib/orders'

const money = (value: string | number) => `₹${Number(value).toLocaleString('en-IN')}`

type OrderDetailsPanelProps = {
  order: ApiOrder
  testId: string
  onClose: () => void
}

export function OrderDetailsPanel({ order, testId, onClose }: OrderDetailsPanelProps) {
  return (
    <section data-testid={testId} className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#f16a3b]">Order details</p>
          <h2 className="mt-1 text-lg font-extrabold text-[#17283d]">{order.orderNumber}</h2>
          {order.user && <p className="mt-1 text-sm text-slate-500">{order.user.name} · {order.user.email} · {order.user.role}</p>}
        </div>
        <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-slate-500 hover:bg-slate-100" aria-label="Close order details">×</button>
      </div>
      <div className="mt-4 divide-y divide-slate-100">
        {order.items.map((item) => (
          <div key={item.id} data-testid={`order-detail-item-${item.productId}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
            <span className="font-semibold text-slate-600">{item.product.name} <span className="text-slate-400">× {item.quantity}</span><span className="mt-1 block text-xs font-normal text-slate-400">{item.product.brand} · Model {item.product.modelNumber}</span></span>
            <span className="text-right"><span className="block text-slate-500">{money(item.unitPrice)} each</span><span className="font-bold text-[#17283d]">{money(item.subtotal)}</span></span>
          </div>
        ))}
      </div>
      <div data-testid="order-payment-details" className="mt-3 space-y-2 border-t border-slate-100 pt-4 text-sm">
        <div className="flex justify-between gap-3 text-slate-600"><span>Payment method</span><span className="font-semibold">{order.paymentMethod === 'UPI' ? 'UPI (legacy order)' : 'Cash on Delivery'}</span></div>
        <div className="flex justify-between gap-3 text-slate-600"><span>Payment status</span><span data-testid="order-payment-status" className="font-semibold">{order.paymentStatus}</span></div>
        <div className="flex justify-between gap-3 text-slate-600"><span>Payment date</span><span data-testid="order-payment-date" className="font-semibold">{order.paymentDate ? new Date(order.paymentDate).toLocaleString('en-IN') : 'Not collected'}</span></div>
        {order.transactionReference && <div className="flex justify-between gap-3 text-slate-600"><span>Transaction reference</span><span data-testid="order-payment-reference" className="break-all text-right font-semibold">{order.transactionReference}</span></div>}
      </div>
      <div className="mt-2 flex justify-between text-base font-extrabold text-[#17283d]"><span>Order total</span><span data-testid="order-detail-total">{money(order.totalAmount)}</span></div>
    </section>
  )
}

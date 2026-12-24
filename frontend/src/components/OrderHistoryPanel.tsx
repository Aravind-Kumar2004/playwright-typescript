import { useEffect, useState } from 'react'
import { fetchMyOrderHistory, orderErrorMessage, orderStatusLabel, type ApiOrder } from '../lib/orders'
import { OrderDetailsPanel } from './OrderDetailsPanel'

const money = (value: string | number) => `₹${Number(value).toLocaleString('en-IN')}`
const PAGE_SIZE = 10

type OrderHistoryPanelProps = {
  testId: string
  emptyTestId: string
  detailsTestId: string
  emptyMessage: string
  orderLabel: string
}

export function OrderHistoryPanel({ testId, emptyTestId, detailsTestId, emptyMessage, orderLabel }: OrderHistoryPanelProps) {
  const [orders, setOrders] = useState<ApiOrder[]>([])
  const [selected, setSelected] = useState<ApiOrder | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetchMyOrderHistory(page, PAGE_SIZE, controller.signal).then((result) => {
      setOrders(result.orders)
      setTotalPages(result.totalPages)
      setSelected((current) => current ? result.orders.find((order) => order.id === current.id) ?? null : null)
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted) {
        setError(orderErrorMessage(requestError, 'Your order history could not be loaded. Please try again.'))
        setOrders([])
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [page, retry])

  return <div data-testid={testId}>
    {loading && <p role="status" data-testid={`${testId}-loading`} className="mt-6 rounded-2xl bg-white p-10 text-center text-sm font-semibold text-slate-500">Loading your orders…</p>}
    {error && !loading && <section role="alert" data-testid={`${testId}-error`} className="mt-6 rounded-2xl border border-red-100 bg-white p-8 text-center"><p className="font-semibold text-red-700">{error}</p><button type="button" data-testid={`${testId}-retry`} onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-full bg-[#17283d] px-5 py-2.5 text-sm font-bold text-white">Try again</button></section>}
    {!loading && !error && <>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[72rem] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr>{['Order number', 'Date', 'Products and quantities', 'Order total', 'Order status', 'Payment', 'Details'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>
        {orders.map((order) => <tr key={order.id} data-testid={`${testId}-row-${order.orderNumber}`} className="border-t border-slate-100"><td className="px-4 py-4 font-bold text-[#17283d]">{order.orderNumber}<span className="mt-1 block text-xs font-normal text-slate-400">ID {order.id}</span></td><td className="px-4 py-4 text-slate-500">{new Date(order.createdAt).toLocaleDateString('en-IN')}</td><td className="max-w-[24rem] px-4 py-4 text-slate-600">{order.items.map((item) => `${item.product.name} × ${item.quantity}`).join(', ')}</td><td className="px-4 py-4 font-semibold">{money(order.totalAmount)}</td><td className="px-4 py-4"><span data-testid={`${testId}-status-${order.orderNumber}`} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{orderStatusLabel(order.orderStatus)}</span></td><td data-testid={`${testId}-payment-${order.orderNumber}`} className="px-4 py-4"><span className="block text-xs font-semibold text-[#17283d]">{order.paymentMethod === 'UPI' ? 'UPI (legacy)' : 'COD'} · {order.paymentStatus}</span><span className="mt-1 block text-xs text-slate-400">{order.paymentDate ? new Date(order.paymentDate).toLocaleDateString('en-IN') : 'Not collected'}</span></td><td className="px-4 py-4"><button type="button" data-testid={`${testId}-view-${order.orderNumber}`} onClick={() => setSelected(order)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#17283d] hover:bg-orange-50">View details</button></td></tr>)}
      </tbody></table>{orders.length === 0 && <p data-testid={emptyTestId} className="p-8 text-center text-sm text-slate-500">{emptyMessage}</p>}</div>
      {totalPages > 1 && <nav aria-label={`${orderLabel} pages`} data-testid={`${testId}-pagination`} className="mt-5 flex items-center justify-center gap-3"><button type="button" data-testid={`${testId}-previous`} disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Previous</button><span data-testid={`${testId}-page-number`} className="text-sm font-semibold text-slate-500">Page {page} of {totalPages}</span><button type="button" data-testid={`${testId}-next`} disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Next</button></nav>}
      {selected && <OrderDetailsPanel order={selected} testId={detailsTestId} onClose={() => setSelected(null)} />}
    </>}
  </div>
}

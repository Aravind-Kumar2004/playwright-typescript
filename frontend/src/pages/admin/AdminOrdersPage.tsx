import { useEffect, useState, type FormEvent } from 'react'
import { OrderDetailsPanel } from '../../components/OrderDetailsPanel'
import { fetchAdminOrders, fetchOrderDetails, orderErrorMessage, orderStatusLabel, ORDER_STATUSES, recordCodPayment, setOrderStatus, type ApiOrder, type ApiOrderStatus } from '../../lib/orders'

const money = (value: string | number) => `₹${Number(value).toLocaleString('en-IN')}`
const PAGE_SIZE = 20

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<ApiOrder[]>([])
  const [statusFilter, setStatusFilter] = useState<ApiOrderStatus | ''>('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [selected, setSelected] = useState<ApiOrder | null>(null)
  const [detailsLoading, setDetailsLoading] = useState('')
  const [actionOrder, setActionOrder] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [paymentReference, setPaymentReference] = useState('')
  const [paymentLoading, setPaymentLoading] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetchAdminOrders({ page, limit: PAGE_SIZE, status: statusFilter || undefined, signal: controller.signal }).then((result) => {
      setOrders(result.orders)
      setTotalPages(result.totalPages)
      setSelected((current) => current ? result.orders.find((order) => order.id === current.id) ?? null : null)
    }).catch((requestError: unknown) => {
      if (!controller.signal.aborted) {
        setError(orderErrorMessage(requestError, 'Orders could not be loaded. Please try again.'))
        setOrders([])
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [page, statusFilter, retry])

  async function viewDetails(orderId: string) {
    setDetailsLoading(orderId)
    setActionError('')
    try {
      setSelected(await fetchOrderDetails(orderId))
    } catch (requestError: unknown) {
      setActionError(orderErrorMessage(requestError, 'Order details could not be loaded.'))
    } finally {
      setDetailsLoading('')
    }
  }

  async function changeStatus(orderId: string, status: ApiOrderStatus) {
    setActionOrder(orderId)
    setActionError('')
    setSuccessMessage('')
    try {
      const updated = await setOrderStatus(orderId, status)
      setOrders((current) => current.map((order) => order.id === updated.id ? { ...order, ...updated } : order))
      setSelected((current) => current?.id === updated.id ? updated : current)
      setSuccessMessage(`Order ${updated.orderNumber} status updated to ${orderStatusLabel(updated.orderStatus)}.`)
      if (statusFilter && updated.orderStatus !== statusFilter) {
        setOrders((current) => current.filter((order) => order.id !== updated.id))
        setSelected((current) => current?.id === updated.id ? null : current)
      }
    } catch (requestError: unknown) {
      setActionError(orderErrorMessage(requestError, 'The order status could not be updated.'))
    } finally {
      setActionOrder('')
    }
  }

  async function collectCashPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const reference = paymentReference.trim()
    if (reference.length > 100) {
      setActionError('Transaction reference must be no more than 100 characters.')
      return
    }
    setPaymentLoading(true)
    setActionError('')
    setSuccessMessage('')
    try {
      const updated = await recordCodPayment(selected.id, reference || undefined)
      setSelected(updated)
      setOrders((current) => current.map((order) => order.id === updated.id ? { ...order, ...updated } : order))
      setPaymentReference('')
      setSuccessMessage(`Cash payment recorded for ${updated.orderNumber}.`)
    } catch (requestError: unknown) {
      setActionError(orderErrorMessage(requestError, 'The cash payment could not be recorded.'))
    } finally {
      setPaymentLoading(false)
    }
  }

  return <div data-testid="admin-orders-page"><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Fulfilment</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Orders</h1><p className="mt-2 text-sm text-slate-500">Review customer and dealer orders and update their status.</p>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"><label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-slate-400">Filter by status<select data-testid="admin-order-status-filter" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as ApiOrderStatus | ''); setPage(1) }} className="min-h-10 min-w-48 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold normal-case tracking-normal text-[#17283d]"><option value="">All statuses</option>{ORDER_STATUSES.map((status) => <option key={status} value={status}>{orderStatusLabel(status)}</option>)}</select></label><p data-testid="admin-order-count" className="text-sm font-semibold text-slate-500">Orders matching filter: {orders.length}</p></div>
    {actionError && <p data-testid="admin-order-action-error" role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{actionError}</p>}
    {successMessage && <p data-testid="admin-order-action-success" role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{successMessage}</p>}
    {loading && <p role="status" data-testid="admin-orders-loading" className="mt-5 rounded-2xl bg-white p-10 text-center text-sm font-semibold text-slate-500">Loading orders…</p>}
    {error && !loading && <section role="alert" data-testid="admin-orders-error" className="mt-5 rounded-2xl border border-red-100 bg-white p-8 text-center"><p className="font-bold text-red-700">{error}</p><button type="button" data-testid="admin-orders-retry" onClick={() => setRetry((value) => value + 1)} className="mt-4 rounded-full bg-[#17283d] px-5 py-2.5 text-sm font-bold text-white">Try again</button></section>}
    {!loading && !error && <>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[76rem] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr>{['Order number', 'Customer / dealer', 'Date', 'Items', 'Amount', 'Status', 'Details'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead><tbody>{orders.map((order) => <tr key={order.id} data-testid={`admin-order-row-${order.orderNumber}`} className="border-t border-slate-100"><td className="px-4 py-4 font-bold text-[#17283d]">{order.orderNumber}<span className="mt-1 block text-xs font-normal text-slate-400">ID {order.id}</span></td><td className="px-4 py-4"><p className="font-semibold">{order.user?.name ?? 'Account unavailable'}</p><p className="text-xs text-slate-400">{order.user?.role ?? 'User'} · {order.user?.email ?? order.userId}</p></td><td className="px-4 py-4 text-slate-500">{new Date(order.createdAt).toLocaleDateString('en-IN')}</td><td className="max-w-[20rem] px-4 py-4 text-slate-600">{order.items.map((item) => `${item.product.name} × ${item.quantity}`).join(', ')}</td><td className="px-4 py-4 font-semibold">{money(order.totalAmount)}</td><td className="px-4 py-4"><select data-testid={`order-status-${order.orderNumber}`} aria-label={`Update status for ${order.orderNumber}`} disabled={actionOrder === order.id} value={order.orderStatus} onChange={(event) => changeStatus(order.id, event.target.value as ApiOrderStatus)} className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-[#17283d] disabled:opacity-50">{ORDER_STATUSES.map((status) => <option key={status} value={status}>{orderStatusLabel(status)}</option>)}</select></td><td className="px-4 py-4"><button type="button" data-testid={`view-order-${order.orderNumber}`} disabled={detailsLoading === order.id} onClick={() => viewDetails(order.id)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#17283d] hover:bg-orange-50 disabled:opacity-50">{detailsLoading === order.id ? 'Loading…' : 'View'}</button></td></tr>)}</tbody></table>{orders.length === 0 && <p data-testid="orders-empty-state" className="p-8 text-center text-slate-500">No orders match this status.</p>}</div>
      {totalPages > 1 && <nav aria-label="Admin order pages" data-testid="admin-orders-pagination" className="mt-5 flex items-center justify-center gap-3"><button type="button" data-testid="admin-orders-previous" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Previous</button><span data-testid="admin-orders-page-number" className="text-sm font-semibold text-slate-500">Page {page} of {totalPages}</span><button type="button" data-testid="admin-orders-next" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Next</button></nav>}
      {selected && <>
        <OrderDetailsPanel order={selected} testId="admin-order-details" onClose={() => setSelected(null)} />
        {selected.paymentMethod === 'CASH_ON_DELIVERY' && selected.paymentStatus === 'PENDING' && <form data-testid="admin-cod-payment-form" onSubmit={collectCashPayment} className="mt-4 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-extrabold text-[#17283d]">Record COD collection</h3><p className="mt-1 text-sm text-slate-500">Mark this order as paid after cash is collected.</p><label className="mt-4 block text-xs font-bold uppercase tracking-wider text-slate-500" htmlFor="cod-payment-reference">Transaction or receipt reference <span className="font-normal normal-case text-slate-400">(optional)</span></label><input id="cod-payment-reference" data-testid="cod-payment-reference" value={paymentReference} maxLength={100} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Receipt reference" className="mt-2 min-h-11 w-full max-w-md rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#f16a3b]"/><button type="submit" data-testid="mark-cod-paid" disabled={paymentLoading} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b] disabled:cursor-wait disabled:opacity-50">{paymentLoading ? 'Saving payment…' : 'Mark as collected'}</button></form>}
      </>}
    </>}
  </div>
}

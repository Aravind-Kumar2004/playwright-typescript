import { Fragment, useCallback, useEffect, useState } from 'react'
import {
  adjustInventory,
  fetchInventory,
  fetchInventoryHistory,
  fetchLowStock,
  inventoryErrorMessage,
  setInventoryQuantity,
  type InventoryItem,
  type InventoryTransaction,
  type LowStockResult,
} from '../../lib/inventory'

function formatDate(value: string): string {
  return new Date(value).toLocaleString()
}

export function AdminInventoryPage() {
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [lowStock, setLowStock] = useState<LowStockResult | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [adjustmentDrafts, setAdjustmentDrafts] = useState<Record<string, string>>({})
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [history, setHistory] = useState<Record<string, InventoryTransaction[]>>({})
  const [historyOpen, setHistoryOpen] = useState<Record<string, boolean>>({})
  const [historyLoading, setHistoryLoading] = useState<Record<string, boolean>>({})
  const [historyErrors, setHistoryErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState<Record<string, string>>({})
  const [busyProduct, setBusyProduct] = useState<string | null>(null)

  const loadInventory = useCallback(async () => {
    setError('')
    try {
      const [items, lowStockResult] = await Promise.all([fetchInventory(), fetchLowStock()])
      setInventory(items.filter((item) => item.product.isActive))
      setLowStock(lowStockResult)
      setDrafts(Object.fromEntries(items.map((item) => [item.productId, String(item.quantity)])))
    } catch (requestError: unknown) {
      setError(inventoryErrorMessage(requestError, 'Inventory could not be loaded. Please try again.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadInventory() }, [loadInventory])

  async function loadHistory(productId: string) {
    setHistoryLoading((current) => ({ ...current, [productId]: true }))
    setHistoryErrors((current) => ({ ...current, [productId]: '' }))
    try {
      const transactions = await fetchInventoryHistory(productId)
      setHistory((current) => ({ ...current, [productId]: transactions }))
    } catch (requestError: unknown) {
      setHistoryErrors((current) => ({ ...current, [productId]: inventoryErrorMessage(requestError, 'Transaction history could not be loaded.') }))
    } finally {
      setHistoryLoading((current) => ({ ...current, [productId]: false }))
    }
  }

  async function submitSet(item: InventoryItem) {
    const quantity = Number(drafts[item.productId])
    if (!Number.isInteger(quantity) || quantity < 0) {
      setActionError((current) => ({ ...current, [item.productId]: 'Enter a non-negative whole number for the new stock.' }))
      return
    }
    await runStockChange(item, () => setInventoryQuantity(item.productId, quantity))
  }

  async function submitAdjustment(item: InventoryItem, adjustmentType: 'ADD' | 'REMOVE') {
    const quantity = Number(adjustmentDrafts[item.productId])
    const reason = reasons[item.productId]?.trim() ?? ''
    if (!Number.isInteger(quantity) || quantity < 1) {
      setActionError((current) => ({ ...current, [item.productId]: 'Enter a positive whole number for the adjustment.' }))
      return
    }
    if (reason.length < 3) {
      setActionError((current) => ({ ...current, [item.productId]: 'Enter a reason of at least three characters.' }))
      return
    }
    await runStockChange(item, () => adjustInventory(item.productId, adjustmentType, quantity, reason))
  }

  async function runStockChange(item: InventoryItem, change: () => Promise<InventoryItem>) {
    setBusyProduct(item.productId)
    setActionError((current) => ({ ...current, [item.productId]: '' }))
    try {
      await change()
      await loadInventory()
      if (historyOpen[item.productId]) await loadHistory(item.productId)
    } catch (requestError: unknown) {
      setActionError((current) => ({ ...current, [item.productId]: inventoryErrorMessage(requestError, 'Stock could not be updated. Please try again.') }))
    } finally {
      setBusyProduct(null)
    }
  }

  async function toggleHistory(productId: string) {
    const willOpen = !historyOpen[productId]
    setHistoryOpen((current) => ({ ...current, [productId]: willOpen }))
    if (willOpen) await loadHistory(productId)
  }

  const displayedLowStockLimit = lowStock ? lowStock.threshold - 1 : 5

  return <div data-testid="admin-inventory-page">
    <p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Stock control</p>
    <h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Inventory</h1>
    <p className="mt-2 text-sm text-slate-500">Update stock levels. Low stock is {displayedLowStockLimit} units or fewer.</p>

    {error && <div role="alert" className="mt-5 flex items-center justify-between gap-4 rounded-xl bg-red-50 p-4 text-sm text-red-800"><span>{error}</span><button type="button" className="font-bold underline" onClick={() => { setLoading(true); void loadInventory() }}>Retry</button></div>}
    {loading && <p role="status" className="mt-6 rounded-xl bg-white p-6 text-sm text-slate-500">Loading inventory…</p>}
    {!loading && !error && <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="w-full min-w-[64rem] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Model</th><th className="px-5 py-3">Current stock</th><th className="px-5 py-3">Set stock</th><th className="px-5 py-3">Adjust stock</th><th className="px-5 py-3">History</th></tr></thead>
        <tbody>{inventory.map((item) => {
          const isLow = lowStock?.inventory.some((lowItem) => lowItem.productId === item.productId) ?? item.quantity <= 5
          const busy = busyProduct === item.productId
          return <Fragment key={item.productId}>
            <tr data-testid={`inventory-row-${item.productId}`} className="border-t border-slate-100 align-top">
              <td className="px-5 py-4 font-bold text-[#17283d]">{item.product.name}</td>
              <td className="px-5 py-4 text-slate-500">{item.product.modelNumber}</td>
              <td className="px-5 py-4"><span data-testid={`stock-value-${item.productId}`} className={`rounded-full px-3 py-1 text-xs font-extrabold ${isLow ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.quantity} · {isLow ? 'Low stock' : 'In stock'}</span></td>
              <td className="px-5 py-3"><div className="flex gap-2"><input aria-label={`New stock for ${item.product.name}`} data-testid={`stock-input-${item.productId}`} type="number" min="0" step="1" value={drafts[item.productId] ?? String(item.quantity)} onChange={(event) => setDrafts((current) => ({ ...current, [item.productId]: event.target.value }))} className="min-h-10 w-24 rounded-lg border border-slate-200 px-3" /><button type="button" data-testid={`save-stock-${item.productId}`} disabled={busy} onClick={() => void submitSet(item)} className="rounded-full bg-[#17283d] px-4 text-xs font-bold text-white disabled:opacity-50">Save</button></div></td>
              <td className="px-5 py-3"><div className="flex flex-col gap-2"><input aria-label={`Adjustment quantity for ${item.product.name}`} data-testid={`adjustment-quantity-${item.productId}`} type="number" min="1" step="1" value={adjustmentDrafts[item.productId] ?? ''} onChange={(event) => setAdjustmentDrafts((current) => ({ ...current, [item.productId]: event.target.value }))} placeholder="Qty" className="min-h-10 w-24 rounded-lg border border-slate-200 px-3" /><input aria-label={`Adjustment reason for ${item.product.name}`} data-testid={`adjustment-reason-${item.productId}`} value={reasons[item.productId] ?? ''} onChange={(event) => setReasons((current) => ({ ...current, [item.productId]: event.target.value }))} placeholder="Reason" className="min-h-10 w-36 rounded-lg border border-slate-200 px-3" /><div className="flex gap-2"><button type="button" data-testid={`add-stock-${item.productId}`} disabled={busy} onClick={() => void submitAdjustment(item, 'ADD')} className="rounded-full bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Add</button><button type="button" data-testid={`remove-stock-${item.productId}`} disabled={busy} onClick={() => void submitAdjustment(item, 'REMOVE')} className="rounded-full bg-red-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Remove</button></div></div></td>
              <td className="px-5 py-3"><button type="button" data-testid={`inventory-history-toggle-${item.productId}`} aria-expanded={Boolean(historyOpen[item.productId])} onClick={() => void toggleHistory(item.productId)} className="rounded-full border border-slate-200 px-3 py-2 text-xs font-bold text-[#17283d]">{historyOpen[item.productId] ? 'Hide history' : 'View history'}</button></td>
            </tr>
            {actionError[item.productId] && <tr key={`${item.productId}-error`}><td colSpan={6} className="px-5 pb-3"><p role="alert" className="text-sm text-red-700">{actionError[item.productId]}</p></td></tr>}
            {historyOpen[item.productId] && <tr key={`${item.productId}-history`} data-testid={`inventory-history-${item.productId}`}><td colSpan={6} className="bg-slate-50 px-5 py-4">
              <h2 className="font-bold text-[#17283d]">Stock transaction history · {item.product.name}</h2>
              {historyLoading[item.productId] && <p role="status" className="mt-2 text-sm text-slate-500">Loading transaction history…</p>}
              {historyErrors[item.productId] && <div role="alert" className="mt-2 text-sm text-red-700"><span>{historyErrors[item.productId]} </span><button type="button" className="font-bold underline" onClick={() => void loadHistory(item.productId)}>Retry</button></div>}
              {!historyLoading[item.productId] && !historyErrors[item.productId] && (history[item.productId]?.length ? <ul className="mt-3 divide-y divide-slate-200">{history[item.productId].map((transaction) => <li key={transaction.id} data-testid="inventory-transaction" className="grid gap-1 py-3 text-sm sm:grid-cols-[10rem_1fr_1fr_1fr]"><span className="font-semibold">{transaction.adjustmentType} · {transaction.quantity}</span><span>{transaction.previousStock} → {transaction.newStock}</span><span>{transaction.reason}</span><span className="text-slate-500">{formatDate(transaction.createdAt)}{transaction.admin?.name ? ` · ${transaction.admin.name}` : ''}</span></li>)}</ul> : <p className="mt-2 text-sm text-slate-500">No stock transactions recorded.</p>)}
            </td></tr>}
          </Fragment>
        })}</tbody>
      </table>
      {inventory.length === 0 && <p className="p-8 text-center text-slate-500">No active products to manage.</p>}
    </div>}
  </div>
}

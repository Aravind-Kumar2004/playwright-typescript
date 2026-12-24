import { useCallback, useEffect, useState } from 'react'
import { getApiError } from '../../context/AuthContext'
import { apiClient } from '../../lib/api'

type DealerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
type DealerAction = Exclude<DealerStatus, 'PENDING'>

interface DealerRecord {
  id: string
  name: string
  businessName: string | null
  email: string
  phone: string | null
  status: DealerStatus
  createdAt: string
}

interface ApiResponse<T> {
  success: boolean
  message?: string
  data: T
}

const statusStyles: Record<DealerStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-red-50 text-red-700',
  SUSPENDED: 'bg-red-50 text-red-700',
}

export function AdminDealersPage() {
  const [dealers, setDealers] = useState<DealerRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  const loadDealers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await apiClient.get<ApiResponse<{ dealers: DealerRecord[] }>>('/admin/dealers')
      setDealers(data.data.dealers)
    } catch (requestError: unknown) {
      setError(getApiError(requestError, 'Dealer accounts could not be loaded. Please try again.').message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDealers()
  }, [loadDealers, retry])

  async function updateStatus(dealerId: string, status: DealerAction) {
    setUpdatingId(dealerId)
    setActionError('')
    try {
      const { data } = await apiClient.patch<ApiResponse<{ dealer: DealerRecord }>>(`/admin/dealers/${dealerId}/status`, { status })
      setDealers((current) => current.map((dealer) => dealer.id === dealerId ? data.data.dealer : dealer))
    } catch (requestError: unknown) {
      setActionError(getApiError(requestError, 'Dealer status could not be updated. Please try again.').message)
    } finally {
      setUpdatingId(null)
    }
  }

  return <div data-testid="admin-dealers-page"><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Partner accounts</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Dealers</h1><p className="mt-2 text-sm text-slate-500">Review applications and manage dealer account access.</p>
    {actionError && <p role="alert" data-testid="dealer-action-error" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{actionError}</p>}
    {loading && <p role="status" data-testid="dealers-loading" className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm font-semibold text-slate-500">Loading dealer accounts…</p>}
    {error && !loading && <section role="alert" data-testid="dealers-error" className="mt-6 rounded-2xl border border-red-100 bg-white p-8 text-center"><p className="font-semibold text-red-700">{error}</p><button type="button" data-testid="dealers-retry" onClick={() => setRetry((current) => current + 1)} className="mt-4 rounded-full bg-[#17283d] px-5 py-2.5 text-sm font-bold text-white">Try again</button></section>}
    {!loading && !error && <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[76rem] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr>{['Dealer', 'Business', 'Email', 'Phone', 'Registered', 'Status', 'Actions'].map((heading) => <th key={heading} className="px-5 py-3">{heading}</th>)}</tr></thead><tbody>{dealers.map((dealer) => <tr key={dealer.id} data-testid={`dealer-row-${dealer.id}`} className="border-t border-slate-100"><td className="px-5 py-4 font-bold text-[#17283d]">{dealer.name}</td><td className="px-5 py-4 font-semibold">{dealer.businessName || '—'}</td><td className="px-5 py-4 text-slate-600">{dealer.email}</td><td className="px-5 py-4 text-slate-600">{dealer.phone || '—'}</td><td className="px-5 py-4 text-slate-600">{new Date(dealer.createdAt).toLocaleDateString('en-IN')}</td><td className="px-5 py-4"><span data-testid={`dealer-status-${dealer.id}`} className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyles[dealer.status]}`}>{dealer.status}</span></td><td className="px-5 py-4"><div className="flex gap-2">{dealer.status === 'PENDING' && <><button type="button" data-testid={`approve-dealer-${dealer.id}`} disabled={updatingId === dealer.id} onClick={() => void updateStatus(dealer.id, 'APPROVED')} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-50">Approve</button><button type="button" data-testid={`reject-dealer-${dealer.id}`} disabled={updatingId === dealer.id} onClick={() => void updateStatus(dealer.id, 'REJECTED')} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50">Reject</button></>}{dealer.status === 'APPROVED' && <button type="button" data-testid={`suspend-dealer-${dealer.id}`} disabled={updatingId === dealer.id} onClick={() => void updateStatus(dealer.id, 'SUSPENDED')} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 disabled:opacity-50">Suspend</button>}{(dealer.status === 'SUSPENDED' || dealer.status === 'REJECTED') && <button type="button" data-testid={`reinstate-dealer-${dealer.id}`} disabled={updatingId === dealer.id} onClick={() => void updateStatus(dealer.id, 'APPROVED')} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-50">Reinstate</button>}</div></td></tr>)}</tbody></table>{dealers.length === 0 && <p data-testid="dealers-empty-state" className="p-8 text-center text-slate-500">No dealer accounts registered.</p>}</div>}
  </div>
}

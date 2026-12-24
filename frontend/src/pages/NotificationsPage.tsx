import { useEffect, useState } from 'react'
import { fetchNotifications, markAllNotificationsRead, markNotificationRead, type AppNotification } from '../lib/notifications'

export function NotificationsPage({ testId }: { testId: string }) {
  const [items, setItems] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    try { const result = await fetchNotifications(); setItems(result.notifications); setError('') }
    catch { setError('Notifications could not be loaded. Please try again.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  async function markOne(item: AppNotification) {
    if (item.readAt || saving) return
    setSaving(true)
    try { const updated = await markNotificationRead(item.id); setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry)) }
    catch { setError('This notification could not be marked as read.') }
    finally { setSaving(false) }
  }

  async function markAll() {
    if (saving || !items.some((item) => !item.readAt)) return
    setSaving(true)
    try { await markAllNotificationsRead(); const now = new Date().toISOString(); setItems((current) => current.map((item) => item.readAt ? item : { ...item, readAt: now })); setError('') }
    catch { setError('Notifications could not be marked as read.') }
    finally { setSaving(false) }
  }

  return <section data-testid={testId} className="rounded-2xl border border-slate-200 bg-white">
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5"><div><h2 className="font-extrabold text-[#17283d]">Your notifications</h2><p className="mt-1 text-xs text-slate-500">Updates about your AutoVolt account and orders.</p></div><button type="button" data-testid={`${testId}-mark-all`} disabled={saving || !items.some((item) => !item.readAt)} onClick={() => void markAll()} className="rounded-full bg-slate-100 px-4 py-2 text-xs font-bold text-[#17283d] disabled:cursor-not-allowed disabled:opacity-50">Mark all as read</button></div>
    {error && <p role="alert" data-testid={`${testId}-error`} className="m-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error} <button type="button" onClick={() => { setLoading(true); void load() }} className="font-bold underline">Retry</button></p>}
    {loading ? <p data-testid={`${testId}-loading`} className="p-8 text-center text-sm text-slate-500">Loading notifications…</p> : !error && items.length === 0 ? <p data-testid={`${testId}-empty`} className="p-8 text-center text-sm text-slate-500">No notifications yet.</p> : <ul className="divide-y divide-slate-100">{items.map((item) => <li key={item.id}><button type="button" data-testid={`${testId}-item-${item.id}`} onClick={() => void markOne(item)} className={`flex w-full gap-4 p-5 text-left hover:bg-slate-50 ${item.readAt ? '' : 'bg-orange-50/40'}`}><span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.readAt ? 'bg-slate-200' : 'bg-[#f16a3b]'}`} /><span className="min-w-0 flex-1"><span className="block font-bold text-[#17283d]">{item.title}</span><span className="mt-1 block text-sm leading-6 text-slate-600">{item.message}</span><time className="mt-2 block text-xs text-slate-400">{new Date(item.createdAt).toLocaleString('en-IN')}</time></span><span className="text-xs font-bold text-slate-400">{item.readAt ? 'Read' : 'Mark read'}</span></button></li>)}</ul>}
  </section>
}

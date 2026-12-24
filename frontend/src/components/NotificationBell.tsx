import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchNotifications, markAllNotificationsRead, markNotificationRead, type AppNotification } from '../lib/notifications'

export function NotificationBell({ pagePath, testId }: { pagePath: string; testId: string }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  async function load() {
    try {
      const result = await fetchNotifications(6)
      setItems(result.notifications)
      setUnreadCount(result.unreadCount)
      setError('')
    } catch {
      setError('Notifications could not be loaded.')
    } finally { setLoading(false) }
  }

  useEffect(() => {
    void load()
    const interval = window.setInterval(() => { void load() }, 60_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    function onOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  async function markOne(item: AppNotification) {
    if (item.readAt || saving) return
    setSaving(true)
    try {
      const updated = await markNotificationRead(item.id)
      setItems((current) => current.map((notification) => notification.id === item.id ? updated : notification))
      setUnreadCount((count) => Math.max(0, count - 1))
    } catch { setError('This notification could not be marked as read.') }
    finally { setSaving(false) }
  }

  async function markAll() {
    if (!unreadCount || saving) return
    setSaving(true)
    try {
      await markAllNotificationsRead()
      const now = new Date().toISOString()
      setItems((current) => current.map((item) => item.readAt ? item : { ...item, readAt: now }))
      setUnreadCount(0)
      setError('')
    } catch { setError('Notifications could not be marked as read.') }
    finally { setSaving(false) }
  }

  return <div ref={rootRef} className="relative">
    <button type="button" aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={open} data-testid={`${testId}-bell`} onClick={() => { setOpen((value) => !value); if (!open) { setLoading(true); void load() } }} className="relative grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-[#17283d] hover:border-[#f16a3b]">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {unreadCount > 0 && <span data-testid={`${testId}-unread-count`} className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#f16a3b] px-1 text-[10px] font-extrabold leading-5 text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <section data-testid={`${testId}-dropdown`} aria-label="Notifications" className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><h2 className="font-extrabold text-[#17283d]">Notifications</h2><button type="button" data-testid={`${testId}-mark-all`} disabled={!unreadCount || saving} onClick={() => void markAll()} className="text-xs font-bold text-[#f16a3b] disabled:text-slate-300">Mark all as read</button></div>
      {loading ? <p data-testid={`${testId}-loading`} className="p-5 text-sm text-slate-500">Loading notifications…</p> : error && !items.length ? <p role="alert" data-testid={`${testId}-error`} className="p-5 text-sm text-red-600">{error}</p> : items.length === 0 ? <p data-testid={`${testId}-empty`} className="p-5 text-sm text-slate-500">You’re all caught up. No notifications yet.</p> : <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">{items.map((item) => <li key={item.id}><button type="button" data-testid={`${testId}-item-${item.id}`} onClick={() => void markOne(item)} className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${item.readAt ? '' : 'bg-orange-50/50'}`}><span className="flex items-start justify-between gap-3"><span className="text-sm font-bold text-[#17283d]">{item.title}</span>{!item.readAt && <span className="mt-1 size-2 shrink-0 rounded-full bg-[#f16a3b]" aria-label="Unread" />}</span><span className="mt-1 block text-xs leading-5 text-slate-600">{item.message}</span><time className="mt-1 block text-[11px] text-slate-400">{new Date(item.createdAt).toLocaleString('en-IN')}</time></button></li>)}</ul>}
      {error && items.length > 0 && <p role="alert" className="px-4 py-2 text-xs text-red-600">{error}</p>}
      <Link to={pagePath} data-testid={`${testId}-view-all`} onClick={() => setOpen(false)} className="block border-t border-slate-100 px-4 py-3 text-center text-xs font-extrabold text-[#f16a3b]">View all notifications</Link>
    </section>}
  </div>
}

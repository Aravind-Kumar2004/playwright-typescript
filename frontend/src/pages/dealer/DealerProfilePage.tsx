import { useState, type FormEvent } from 'react'
import { FormField } from '../../components/FormField'
import { useAuth } from '../../context/AuthContext'

export function DealerProfilePage() {
  const { user, users, updateProfile } = useAuth()
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', businessName: user?.businessName ?? '', email: user?.email ?? '', phone: user?.phone ?? '', businessAddress: user?.businessAddress ?? '', gstin: user?.gstin ?? '' })
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.fullName.trim() || !form.businessName.trim() || !form.businessAddress.trim()) return setError('Owner name, business name and address are required.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a valid email address.')
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) return setError('Enter a valid 10-digit Indian mobile number.')
    if (users.some((account) => account.id !== user?.id && account.email.toLowerCase() === form.email.trim().toLowerCase())) return setError('That email address is already used by another account.')
    updateProfile(user!.id, { ...form, fullName: form.fullName.trim(), businessName: form.businessName.trim(), email: form.email.trim(), phone: form.phone.trim(), businessAddress: form.businessAddress.trim() })
    setError('')
    setSaved(true)
  }
  const fields: { key: keyof typeof form; label: string; type?: string; autoComplete?: string; inputMode?: 'tel' | 'email' }[] = [
    { key: 'fullName', label: 'Owner name', autoComplete: 'name' },
    { key: 'businessName', label: 'Business name', autoComplete: 'organization' },
    { key: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
    { key: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel', inputMode: 'tel' },
    { key: 'businessAddress', label: 'Business address', autoComplete: 'street-address' },
    { key: 'gstin', label: 'GSTIN' },
  ]
  return <div data-testid="dealer-profile-page"><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Account information</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">My Profile</h1><p className="mt-2 text-sm text-slate-500">Manage your owner and business contact details.</p><form onSubmit={submit} noValidate className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="grid gap-4 sm:grid-cols-2">{fields.map(({ key, label, ...props }) => <FormField key={key} label={label} name={`profile-${key}`} value={form[key]} onChange={(e) => { setForm((current) => ({ ...current, [key]: e.target.value })); setSaved(false); setError('') }} testId={`dealer-profile-${key}`} required={key !== 'gstin'} {...props} />)}</div>{error && <p role="alert" data-testid="dealer-profile-error" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}{saved && <p role="status" data-testid="dealer-profile-saved" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">Profile details saved.</p>}<button type="submit" data-testid="dealer-profile-save" className="mt-5 min-h-11 rounded-full bg-[#17283d] px-6 text-sm font-bold text-white hover:bg-[#f16a3b]">Save profile</button></form></div>
}

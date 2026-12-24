import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FormField } from '../components/FormField'
import { PasswordField } from '../components/PasswordField'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { getApiError, useAuth, type RegistrationDetails } from '../context/AuthContext'

type RegistrationField = 'fullName' | 'email' | 'phone' | 'password' | 'confirmPassword' | 'businessName' | 'businessAddress' | 'gstin'
type Errors = Partial<Record<RegistrationField, string>>

export function RegisterPage() {
  const { register, user, loading } = useAuth()
  const navigate = useNavigate()
  const [role, setRole] = useState<'CUSTOMER' | 'DEALER'>('CUSTOMER')
  const [values, setValues] = useState({ fullName: '', email: '', phone: '', password: '', confirmPassword: '', businessName: '', businessAddress: '', gstin: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <main className="grid min-h-screen place-items-center text-sm font-semibold text-slate-500" data-testid="auth-loading">Checking your session…</main>
  if (user) {
    const destination = user.role === 'ADMIN' ? '/admin/dashboard' : user.role === 'DEALER' ? (user.dealerStatus === 'APPROVED' ? '/dealer/dashboard' : '/dealer/pending-approval') : '/'
    return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-3xl px-5 py-16 text-center"><p className="text-lg font-bold text-[#17283d]">You’re already signed in.</p><Link to={destination} className="mt-4 inline-flex font-bold text-[#f16a3b]">Continue to your account</Link></main><SiteFooter /></div>
  }

  function update(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Errors = {}
    if (!values.fullName.trim()) nextErrors.fullName = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) nextErrors.email = 'Enter a valid email address.'
    if (!/^[6-9]\d{9}$/.test(values.phone.trim())) nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.'
    if (values.password.length < 8) nextErrors.password = 'Password must be at least 8 characters.'
    if (values.confirmPassword !== values.password) nextErrors.confirmPassword = 'Passwords do not match.'
    if (role === 'DEALER' && !values.businessName.trim()) nextErrors.businessName = 'Enter your business name.'
    if (role === 'DEALER' && !values.businessAddress.trim()) nextErrors.businessAddress = 'Enter your business address.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    const details: RegistrationDetails = { fullName: values.fullName, email: values.email, phone: values.phone, password: values.password, role, ...(role === 'DEALER' ? { businessName: values.businessName, businessAddress: values.businessAddress, gstin: values.gstin || undefined } : {}) }
    setSubmitting(true)
    try {
      const registeredUser = await register(details)
      if (registeredUser.role === 'DEALER') {
        navigate('/dealer/pending-approval', { replace: true, state: { pendingUser: registeredUser, registrationComplete: true } })
      } else {
        navigate('/login', { replace: true, state: { registrationSuccess: 'Your account was created. You can now sign in.' } })
      }
    } catch (requestError: unknown) {
      const apiError = getApiError(requestError, 'Unable to create your account. Please try again.')
      setFormError(apiError.message)
      if (apiError.fields) {
        setErrors((current) => ({ ...current, email: apiError.fields?.email, phone: apiError.fields?.phone, fullName: apiError.fields?.name, businessName: apiError.fields?.businessName, businessAddress: apiError.fields?.businessAddress, gstin: apiError.fields?.gstin }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16"><section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"><p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Join AutoVolt</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#17283d]">Create your account</h1><p className="mt-2 text-sm text-slate-500">Register as a customer or apply to become an AutoVolt dealer.</p>
    <form onSubmit={submit} noValidate className="mt-7 space-y-5">
      <fieldset><legend className="mb-2 text-sm font-bold text-[#17283d]">Account type</legend><div className="grid grid-cols-2 gap-3">{(['CUSTOMER', 'DEALER'] as const).map((item) => <label key={item} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 text-sm font-bold ${role === item ? 'border-[#f16a3b] bg-orange-50/50 text-[#17283d]' : 'border-slate-200 text-slate-600'}`}><input type="radio" name="accountType" value={item} checked={role === item} onChange={() => setRole(item)} data-testid={`register-role-${item.toLowerCase()}`} className="accent-[#f16a3b]" />{item === 'CUSTOMER' ? 'Customer' : 'Dealer'}</label>)}</div></fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" name="fullName" autoComplete="name" value={values.fullName} onChange={(e) => update('fullName', e.target.value)} error={errors.fullName} testId="register-full-name" required />
        <FormField label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={(e) => update('email', e.target.value)} error={errors.email} testId="register-email" required />
        <FormField label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={values.phone} onChange={(e) => update('phone', e.target.value)} error={errors.phone} testId="register-phone" required />
        <div />
        <PasswordField label="Password" name="password" autoComplete="new-password" value={values.password} onChange={(e) => update('password', e.target.value)} error={errors.password} testId="register-password" required />
        <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" value={values.confirmPassword} onChange={(e) => update('confirmPassword', e.target.value)} error={errors.confirmPassword} testId="register-confirm-password" required />
      </div>
      {role === 'DEALER' && <section data-testid="dealer-registration-fields" className="space-y-4 rounded-2xl bg-slate-50 p-4 sm:p-5"><h2 className="text-sm font-extrabold text-[#17283d]">Dealer business details</h2><FormField label="Business name" name="businessName" autoComplete="organization" value={values.businessName} onChange={(e) => update('businessName', e.target.value)} error={errors.businessName} testId="register-business-name" required /><FormField label="Business address" name="businessAddress" autoComplete="street-address" value={values.businessAddress} onChange={(e) => update('businessAddress', e.target.value)} error={errors.businessAddress} testId="register-business-address" required /><FormField label="GSTIN (optional)" name="gstin" value={values.gstin} onChange={(e) => update('gstin', e.target.value.toUpperCase())} testId="register-gstin" /></section>}
      {formError && <p role="alert" data-testid="register-error" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{formError}</p>}
      <button type="submit" data-testid="register-submit" disabled={submitting} className="min-h-12 w-full rounded-full bg-[#17283d] px-5 text-sm font-extrabold text-white transition hover:bg-[#f16a3b] disabled:cursor-wait disabled:opacity-60">{submitting ? 'Creating account…' : 'Create account'}</button>
    </form>
    <p className="mt-5 text-center text-sm text-slate-500">Already have an account? <Link to="/login" className="font-bold text-[#f16a3b]">Log in</Link></p>
    {role === 'DEALER' && <p className="mt-3 text-center text-xs text-slate-400">New dealer accounts remain pending until approved by an administrator.</p>}
  </section></main><SiteFooter /></div>
}

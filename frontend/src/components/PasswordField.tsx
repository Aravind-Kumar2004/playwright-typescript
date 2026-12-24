import { useState, type InputHTMLAttributes } from 'react'

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  error?: string
  testId: string
}

export function PasswordField({ label, error, id, testId, ...props }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const fieldId = id ?? props.name
  return <div>
    <label htmlFor={fieldId} className="mb-1.5 block text-sm font-bold text-[#17283d]">{label}</label>
    <div className="relative">
      <input {...props} id={fieldId} data-testid={testId} type={visible ? 'text' : 'password'} aria-invalid={Boolean(error)} className={`min-h-12 w-full rounded-xl border bg-slate-50 px-4 pr-16 text-sm outline-none transition focus:bg-white focus:ring-4 ${error ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-slate-200 focus:border-[#f16a3b] focus:ring-orange-100'}`} />
      <button type="button" data-testid={`${testId}-toggle`} aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible((current) => !current)} className="absolute inset-y-0 right-3 text-xs font-bold text-slate-500 hover:text-[#f16a3b]">{visible ? 'Hide' : 'Show'}</button>
    </div>
    {error && <p data-testid={`${testId}-error`} className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
  </div>
}

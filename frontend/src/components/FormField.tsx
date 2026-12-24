import type { InputHTMLAttributes } from 'react'

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  testId: string
}

export function FormField({ label, error, id, testId, ...inputProps }: FormFieldProps) {
  const fieldId = id ?? inputProps.name
  const errorId = `${fieldId}-error`

  return (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-bold text-[#17283d]">{label}</label>
      <input id={fieldId} data-testid={testId} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...inputProps} className={`min-h-12 w-full rounded-xl border bg-slate-50 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:bg-white focus:ring-4 ${error ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-slate-200 focus:border-[#f16a3b] focus:ring-orange-100'}`} />
      {error && <p id={errorId} data-testid={`${testId}-error`} className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  )
}

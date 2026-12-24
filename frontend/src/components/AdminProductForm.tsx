import { useState, type FormEvent } from 'react'
import { categories, type BatteryProduct, type ProductCategory } from '../data/products'
import { FormField } from './FormField'

const emptyProduct = (): BatteryProduct => ({ id: '', name: '', brand: '', model: '', category: categories[0], voltage: 12, capacityAh: 0, retailPrice: 0, wholesalePrice: 0, stock: 0, active: true, image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=85', imageAlt: 'Automotive battery' })

export function AdminProductForm({ initialProduct, onSave, onCancel }: { initialProduct?: BatteryProduct; onSave: (product: BatteryProduct) => void; onCancel: () => void }) {
  const [form, setForm] = useState<BatteryProduct>(initialProduct ?? emptyProduct())
  const [error, setError] = useState('')
  const editing = Boolean(initialProduct)

  function update<K extends keyof BatteryProduct>(key: K, value: BatteryProduct[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.name.trim() || !form.brand.trim() || !form.model.trim()) return setError('Product name, brand and model are required.')
    if (![form.voltage, form.capacityAh, form.retailPrice, form.wholesalePrice, form.stock].every(Number.isFinite) || form.voltage <= 0 || form.capacityAh <= 0 || form.retailPrice <= 0 || form.wholesalePrice < 0 || form.wholesalePrice > form.retailPrice || form.stock < 0 || !Number.isInteger(form.stock)) return setError('Voltage, capacity and retail price must be positive. Wholesale price must be between zero and retail price; stock must be a non-negative whole number.')
    setError('')
    onSave({ ...form, id: form.id || `product-${crypto.randomUUID()}`, name: form.name.trim(), brand: form.brand.trim(), model: form.model.trim() })
  }

  const numericFields: { key: 'voltage' | 'capacityAh' | 'retailPrice' | 'wholesalePrice' | 'stock'; label: string; min: number; step?: number }[] = [
    { key: 'voltage', label: 'Voltage (V)', min: 1 },
    { key: 'capacityAh', label: 'Capacity (Ah)', min: 1 },
    { key: 'retailPrice', label: 'Retail price (₹)', min: 0.01, step: 0.01 },
    { key: 'wholesalePrice', label: 'Wholesale price (₹)', min: 0, step: 0.01 },
    { key: 'stock', label: 'Available stock', min: 0 },
  ]

  return <form onSubmit={submit} noValidate data-testid="admin-product-form" className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
    <div className="flex items-center justify-between"><h3 className="font-extrabold text-[#17283d]">{editing ? 'Edit product' : 'Add a battery product'}</h3><button type="button" onClick={onCancel} aria-label="Close product form" className="rounded-full px-3 py-1 text-slate-500 hover:bg-white">×</button></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <FormField label="Product name" name="productName" value={form.name} onChange={(e) => update('name', e.target.value)} testId="admin-product-name" required />
      <FormField label="Brand" name="productBrand" value={form.brand} onChange={(e) => update('brand', e.target.value)} testId="admin-product-brand" required />
      <FormField label="Model number" name="productModel" value={form.model} onChange={(e) => update('model', e.target.value)} testId="admin-product-model" required />
      <div><label htmlFor="productCategory" className="mb-1.5 block text-sm font-bold text-[#17283d]">Category</label><select id="productCategory" data-testid="admin-product-category" value={form.category} onChange={(e) => update('category', e.target.value as ProductCategory)} className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm">{categories.map((category) => <option key={category}>{category}</option>)}</select></div>
      {numericFields.map(({ key, label, min, step }) => <FormField key={key} label={label} name={`product-${key}`} type="number" min={min} step={step ?? 1} value={form[key]} onChange={(e) => update(key, Number(e.target.value))} testId={`admin-product-${key}`} required />)}
    </div>
    {error && <p role="alert" data-testid="admin-product-error" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
    <div className="mt-5 flex justify-end gap-3"><button type="button" onClick={onCancel} className="min-h-10 rounded-full px-4 text-sm font-bold text-slate-500 hover:bg-white">Cancel</button><button type="submit" data-testid="admin-product-save" className="min-h-10 rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b]">{editing ? 'Save changes' : 'Add product'}</button></div>
  </form>
}

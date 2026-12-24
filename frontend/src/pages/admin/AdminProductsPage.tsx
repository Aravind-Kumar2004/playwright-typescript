import { useMemo, useState } from 'react'
import { AdminProductForm } from '../../components/AdminProductForm'
import { useAdminData } from '../../context/AdminDataContext'
import type { BatteryProduct } from '../../data/products'

export function AdminProductsPage() {
  const { products, addProduct, saveProduct, setProductActive } = useAdminData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<BatteryProduct | null>(null)
  const [adding, setAdding] = useState(false)
  const visible = useMemo(() => products.filter((p) => `${p.name} ${p.brand} ${p.model}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query])

  function save(product: BatteryProduct) {
    if (editing) saveProduct(product)
    else addProduct(product)
    setEditing(null)
    setAdding(false)
  }

  return <div data-testid="admin-products-page"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Catalogue</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Products</h1><p className="mt-2 text-sm text-slate-500">Manage product details and pricing.</p></div><button type="button" data-testid="add-product" onClick={() => { setAdding(true); setEditing(null) }} className="min-h-11 rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b]">+ Add product</button></div>
    {(adding || editing) && <div className="mt-5"><AdminProductForm key={editing?.id ?? 'new-product'} initialProduct={editing ?? undefined} onSave={save} onCancel={() => { setAdding(false); setEditing(null) }} /></div>}
    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm font-semibold text-slate-500">{visible.length} products</p><input type="search" data-testid="admin-product-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, brand or model" className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm sm:max-w-xs" /></div>
    <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[65rem] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr>{['Product', 'Category', 'Specs', 'Retail', 'Wholesale', 'Stock', 'Status', 'Actions'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{visible.map((product) => <tr key={product.id} data-testid={`admin-product-row-${product.id}`} className="border-t border-slate-100"><td className="px-4 py-3"><p className="font-bold text-[#17283d]">{product.name}</p><p className="text-xs text-slate-400">{product.brand} · {product.model}</p></td><td className="px-4 py-3 text-slate-600">{product.category}</td><td className="px-4 py-3 text-slate-600">{product.voltage}V · {product.capacityAh}Ah</td><td className="px-4 py-3 font-semibold">₹{product.retailPrice.toLocaleString('en-IN')}</td><td className="px-4 py-3">₹{product.wholesalePrice.toLocaleString('en-IN')}</td><td className="px-4 py-3 font-bold">{product.stock}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${product.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{product.active ? 'Active' : 'Inactive'}</span></td><td className="px-4 py-3"><div className="flex gap-2"><button type="button" data-testid={`edit-product-${product.id}`} onClick={() => { setEditing(product); setAdding(false) }} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#17283d] hover:bg-orange-50">Edit</button><button type="button" data-testid={`toggle-product-${product.id}`} onClick={() => setProductActive(product.id, !product.active)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-red-50">{product.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}</tbody></table>{visible.length === 0 && <p data-testid="products-empty-state" className="p-8 text-center text-sm text-slate-500">No products match this search.</p>}</div>
  </div>
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { useProductCatalogue } from '../../hooks/useProductCatalogue'
import { toCartProduct } from '../../lib/products'

export function DealerProductsPage() {
  const { addItem, items } = useCart()
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [feedback, setFeedback] = useState('')
  const { categories, products, page, setPage, total, totalPages, loading, error, retryLoading } = useProductCatalogue(query, categoryId || undefined)

  function add(product: (typeof products)[number]) {
    const inCart = items.find((item) => item.product.id === product.id)?.quantity ?? 0
    const quantity = quantities[product.id] ?? 1
    if (inCart + quantity > product.stock) {
      setFeedback(`Only ${Math.max(0, product.stock - inCart)} more unit(s) of ${product.name} are available.`)
      return
    }
    if (product.wholesalePrice === undefined) {
      setFeedback('Wholesale pricing is unavailable. Please sign in with an approved dealer account again.')
      return
    }
    addItem(toCartProduct(product), product.wholesalePrice, quantity)
    setFeedback(`${quantity} × ${product.name} added to your wholesale cart.`)
  }

  return <div data-testid="dealer-products-page"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Dealer pricing</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Wholesale products</h1><p className="mt-2 text-sm text-slate-500">Approved dealer prices across our available battery range.</p></div><Link to="/dealer/cart" data-testid="dealer-view-cart" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b]">View cart ({items.reduce((sum, item) => sum + item.quantity, 0)})</Link></div>
    <div className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 lg:grid-cols-[minmax(14rem,1fr)_auto]"><input type="search" aria-label="Search products" data-testid="dealer-product-search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search name, brand or model" className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm"/><div className="flex flex-wrap gap-2"><button type="button" data-testid="dealer-category-all" aria-pressed={categoryId === ''} onClick={() => { setCategoryId(''); setPage(1) }} className={`rounded-full px-4 py-2 text-xs font-bold ${categoryId === '' ? 'bg-[#17283d] text-white' : 'bg-slate-100 text-slate-600'}`}>All</button>{categories.map((item) => <button key={item.id} type="button" data-testid={`dealer-category-${item.name.split(' ')[0].toLowerCase()}`} aria-pressed={categoryId === item.id} onClick={() => { setCategoryId(item.id); setPage(1) }} className={`rounded-full px-4 py-2 text-xs font-bold ${categoryId === item.id ? 'bg-[#17283d] text-white' : 'bg-slate-100 text-slate-600'}`}>{item.name}</button>)}</div></div>
    {feedback && <p role="status" aria-live="polite" data-testid="dealer-cart-feedback" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{feedback}</p>}
    <p className="mt-5 text-sm font-semibold text-slate-500" data-testid="dealer-product-result-count">{total} products</p>
    {loading && <p role="status" data-testid="dealer-products-loading" className="mt-3 rounded-2xl bg-white p-10 text-center text-sm font-semibold text-slate-500">Loading wholesale products…</p>}
    {error && !loading && <section role="alert" data-testid="dealer-products-error" className="mt-3 rounded-2xl border border-red-100 bg-white p-8 text-center"><p className="font-bold text-red-700">{error}</p><button type="button" data-testid="dealer-products-retry" onClick={retryLoading} className="mt-4 rounded-full bg-[#17283d] px-5 py-2.5 text-sm font-bold text-white">Try again</button></section>}
    {!loading && !error && <>
      <div className="mt-3 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{products.map((product) => { const quantityInCart = items.find((item) => item.product.id === product.id)?.quantity ?? 0; const maxAvailable = Math.max(0, product.stock - quantityInCart); const quantity = Math.min(quantities[product.id] ?? 1, Math.max(1, maxAvailable)); return <article key={product.id} data-testid={`dealer-product-${product.id}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="relative h-48 bg-slate-100"><img src={product.image} alt={product.imageAlt} loading="lazy" className="size-full object-cover"/><span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#17283d]">{product.category.replace(' Batteries', '')}</span></div><div className="p-5"><p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#f16a3b]">{product.brand}</p><h2 className="mt-2 text-lg font-extrabold text-[#17283d]">{product.name}</h2><p className="mt-1 text-sm text-slate-500">Model {product.model}</p>{product.description && <p className="mt-2 text-sm leading-6 text-slate-600">{product.description}</p>}<div className="mt-4 flex gap-3"><span className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{product.voltage}V</span><span className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{product.capacityAh} Ah</span><span className="ml-auto text-xs font-semibold text-slate-400">{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</span></div><div className="mt-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Wholesale price</p><p data-testid={`dealer-price-${product.id}`} className="mt-1 text-xl font-extrabold text-[#17283d]">{product.wholesalePrice === undefined ? 'Unavailable' : `₹${product.wholesalePrice.toLocaleString('en-IN')}`}</p></div><div className="mt-4 flex gap-3"><label className="flex items-center gap-2 text-xs font-bold text-slate-500">Qty<input aria-label={`Quantity for ${product.name}`} data-testid={`dealer-quantity-${product.id}`} type="number" min="1" max={maxAvailable} value={quantity} disabled={maxAvailable === 0} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: Math.max(1, Math.min(maxAvailable, Number(event.target.value) || 1)) }))} className="h-11 w-20 rounded-xl border border-slate-200 px-3 text-sm text-[#17283d] disabled:bg-slate-100"/></label><button type="button" data-testid={`dealer-add-${product.id}`} disabled={maxAvailable === 0 || product.wholesalePrice === undefined} onClick={() => add(product)} className="min-h-11 flex-1 rounded-full bg-[#17283d] px-4 text-sm font-bold text-white hover:bg-[#f16a3b] disabled:bg-slate-300">{maxAvailable === 0 ? 'Out of stock' : 'Add to Cart'}</button></div></div></article>})}</div>
      {products.length === 0 && <p data-testid="dealer-products-empty" className="mt-4 rounded-2xl bg-white p-10 text-center text-slate-500">No products match your search.</p>}
      {totalPages > 1 && <nav aria-label="Dealer product pages" data-testid="dealer-product-pagination" className="mt-7 flex items-center justify-center gap-3"><button type="button" data-testid="dealer-products-previous-page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Previous</button><span data-testid="dealer-products-page-number" className="text-sm font-semibold text-slate-500">Page {page} of {totalPages}</span><button type="button" data-testid="dealer-products-next-page" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Next</button></nav>}
    </>}
  </div>
}

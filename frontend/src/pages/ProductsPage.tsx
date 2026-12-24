import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ProductCard } from '../components/ProductCard'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useProductCatalogue } from '../hooks/useProductCatalogue'
import { toCartProduct } from '../lib/products'

export function ProductsPage() {
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [cartMessage, setCartMessage] = useState('')
  const { addItem } = useCart()
  const { user } = useAuth()
  const { categories, products, page, setPage, total, totalPages, loading, error, retryLoading } = useProductCatalogue(query, categoryId || undefined)
  if (user?.role === 'DEALER' && user.dealerStatus === 'APPROVED') return <Navigate to="/dealer/products" replace />

  function addToCart(product: (typeof products)[number]) {
    addItem(toCartProduct(product))
    setCartMessage(`${product.name} added to your cart.`)
  }

  return (
    <div className="min-h-screen overflow-hidden">
      <SiteHeader />
      <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <Link to="/" className="text-sm font-bold text-slate-500 transition hover:text-[#f16a3b]">← Back to home</Link>
        <div className="mt-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Find your power</p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[#17283d] sm:text-5xl">Battery catalogue</h1>
            <p className="mt-3 max-w-xl leading-7 text-slate-600">Reliable power for every journey. Explore batteries for cars, bikes and heavy duty vehicles.</p>
          </div>
        </div>

        <div className="mt-9 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
          <label htmlFor="product-search" className="sr-only">Search by product name, brand or model</label>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8"/><path d="m16 16 4.3 4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
              <input id="product-search" data-testid="product-search" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search batteries or brands" className="min-h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-12 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#f16a3b] focus:bg-white focus:ring-4 focus:ring-orange-100" />
            </div>
            <div className="flex flex-wrap gap-2" aria-label="Filter by category">
              <button type="button" data-testid="category-filter-all" aria-pressed={categoryId === ''} onClick={() => { setCategoryId(''); setPage(1) }} className={`min-h-10 rounded-full px-4 text-sm font-bold transition ${categoryId === '' ? 'bg-[#17283d] text-white' : 'bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-[#f16a3b]'}`}>All Batteries</button>
              {categories.map((item) => <button key={item.id} type="button" data-testid={`category-filter-${item.name.split(' ')[0].toLowerCase()}`} aria-pressed={categoryId === item.id} onClick={() => { setCategoryId(item.id); setPage(1) }} className={`min-h-10 rounded-full px-4 text-sm font-bold transition ${categoryId === item.id ? 'bg-[#17283d] text-white' : 'bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-[#f16a3b]'}`}>{item.name}</button>)}
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-500" data-testid="product-result-count">Showing <span className="text-[#17283d]">{total}</span> products</p>
          <p className="hidden text-xs font-semibold text-slate-400 sm:block">Retail prices · Inclusive of taxes</p>
        </div>
        {loading && <div role="status" data-testid="products-loading" className="mt-5 rounded-3xl bg-white p-12 text-center text-sm font-semibold text-slate-500">Loading batteries…</div>}
        {error && !loading && <section role="alert" data-testid="products-error" className="mt-5 rounded-3xl border border-red-100 bg-white p-8 text-center"><p className="font-bold text-red-700">{error}</p><button type="button" data-testid="products-retry" onClick={retryLoading} className="mt-4 rounded-full bg-[#17283d] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#f16a3b]">Try again</button></section>}
        {!loading && !error && <>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => <ProductCard key={product.id} product={product} onAddToCart={addToCart} />)}
          </div>
          {products.length === 0 && <div data-testid="empty-products" className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><p className="text-lg font-bold text-[#17283d]">No batteries found</p><p className="mt-2 text-sm text-slate-500">Try another search or choose a different category.</p></div>}
          {totalPages > 1 && <nav aria-label="Product pages" data-testid="product-pagination" className="mt-8 flex items-center justify-center gap-3"><button type="button" data-testid="products-previous-page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Previous</button><span data-testid="products-page-number" className="text-sm font-semibold text-slate-500">Page {page} of {totalPages}</span><button type="button" data-testid="products-next-page" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="min-h-10 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] disabled:opacity-40">Next</button></nav>}
        </>}
        <p role="status" aria-live="polite" data-testid="cart-feedback" className="sr-only">{cartMessage}</p>
      </main>
      <SiteFooter />
    </div>
  )
}

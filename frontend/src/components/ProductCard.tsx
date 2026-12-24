import type { CatalogueProduct } from '../lib/products'
import { useCart } from '../context/CartContext'

type ProductCardProps = { product: CatalogueProduct; onAddToCart: (product: CatalogueProduct) => void }

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const { items } = useCart()
  const isAtStockLimit = (items.find((item) => item.product.id === product.id)?.quantity ?? 0) >= product.stock
  return (
    <article data-testid={`product-card-${product.id}`} className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5">
      <div className="relative h-52 overflow-hidden bg-slate-100">
        <img src={product.image} alt={product.imageAlt} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-[#17283d]">{product.category.replace(' Batteries', '')}</span>
      </div>
      <div className="p-5">
        <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#f16a3b]">{product.brand}</p>
        <h2 className="mt-2 text-lg font-extrabold tracking-tight text-[#17283d]">{product.name}</h2>
        <p className="mt-1 text-sm text-slate-500">Model {product.model}</p>
        {product.description && <p className="mt-2 text-sm leading-6 text-slate-600">{product.description}</p>}
        <div className="mt-5 flex gap-3">
          <div className="flex-1 rounded-xl bg-slate-50 px-3 py-2"><p className="text-[0.65rem] font-bold uppercase tracking-wider text-slate-400">Voltage</p><p className="mt-0.5 font-bold">{product.voltage}V</p></div>
          <div className="flex-1 rounded-xl bg-slate-50 px-3 py-2"><p className="text-[0.65rem] font-bold uppercase tracking-wider text-slate-400">Capacity</p><p className="mt-0.5 font-bold">{product.capacityAh} Ah</p></div>
        </div>
        <p data-testid={`product-availability-${product.id}`} className={`mt-4 text-xs font-bold ${product.stock > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{product.stock > 0 ? `${product.stock} available` : 'Out of stock'}</p>
        <div className="mt-5 flex items-center justify-between gap-3">
          <div><p className="text-[0.65rem] font-bold uppercase tracking-wider text-slate-400">Retail price</p><p className="text-xl font-extrabold tracking-tight text-[#17283d]">{product.retailPrice === undefined ? 'Unavailable' : `₹${product.retailPrice.toLocaleString('en-IN')}`}</p></div>
          <button type="button" data-testid={`add-to-cart-${product.id}`} disabled={isAtStockLimit || product.stock <= 0} onClick={() => onAddToCart(product)} className="min-h-11 rounded-full bg-[#17283d] px-4 text-sm font-bold text-white transition hover:bg-[#f16a3b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f16a3b] disabled:cursor-not-allowed disabled:bg-slate-300">{product.stock <= 0 ? 'Out of stock' : isAtStockLimit ? 'Max stock added' : 'Add to Cart'}</button>
        </div>
      </div>
    </article>
  )
}

import type { CartItem } from '../context/CartContext'

type CartItemRowProps = {
  item: CartItem
  onIncrease: () => void
  onDecrease: () => void
  onRemove: () => void
}

const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`

export function CartItemRow({ item, onIncrease, onDecrease, onRemove }: CartItemRowProps) {
  const { product, quantity } = item
  const unitPrice = item.unitPrice ?? product.retailPrice

  return (
    <article data-testid={`cart-item-${product.id}`} className="flex flex-col gap-4 border-b border-slate-100 py-5 last:border-b-0 sm:flex-row sm:items-center">
      <img src={product.image} alt={product.imageAlt} className="size-24 shrink-0 rounded-2xl bg-slate-100 object-cover" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">{product.brand}</p>
        <h2 className="mt-1 font-extrabold text-[#17283d]">{product.name}</h2>
        <p className="mt-1 text-sm text-slate-500">Model {product.model}</p>
        <p className="mt-2 text-sm font-semibold text-slate-600">Unit price: {formatPrice(unitPrice)}</p>
      </div>
      <div className="flex items-center justify-between gap-5 sm:justify-end">
        <div className="inline-flex items-center rounded-full border border-slate-200" aria-label={`Quantity for ${product.name}`}>
          <button type="button" data-testid={`decrease-quantity-${product.id}`} aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={onDecrease} className="grid size-10 place-items-center rounded-l-full font-bold text-[#17283d] hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300">−</button>
          <span data-testid={`quantity-${product.id}`} className="min-w-8 text-center text-sm font-bold">{quantity}</span>
          <button type="button" data-testid={`increase-quantity-${product.id}`} aria-label={`Increase ${product.name} quantity`} disabled={quantity >= product.stock} onClick={onIncrease} className="grid size-10 place-items-center rounded-r-full font-bold text-[#17283d] hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300">+</button>
        </div>
        <div className="min-w-24 text-right">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Subtotal</p>
          <p data-testid={`subtotal-${product.id}`} className="mt-1 font-extrabold text-[#17283d]">{formatPrice(unitPrice * quantity)}</p>
        </div>
        <button type="button" data-testid={`remove-item-${product.id}`} onClick={onRemove} aria-label={`Remove ${product.name} from cart`} className="rounded-full p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
      </div>
    </article>
  )
}

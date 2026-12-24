import { Link, Navigate } from 'react-router-dom'
import { CartItemRow } from '../components/CartItemRow'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'

const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`

export function CartPage() {
  const { items, total, increaseQuantity, decreaseQuantity, removeItem } = useCart()
  const { user } = useAuth()
  if (user?.role === 'DEALER' && user.dealerStatus !== 'APPROVED') return <Navigate to={user.dealerStatus === 'PENDING' ? '/dealer/pending-approval' : '/dealer/account-status'} replace />

  return (
    <div className="min-h-screen overflow-hidden">
      <SiteHeader />
      <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Your selection</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[#17283d] sm:text-5xl">Shopping cart</h1>
        {items.length === 0 ? (
          <section data-testid="empty-cart" className="mt-9 rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-orange-50 text-[#f16a3b]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-8"><path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.6L20 9H6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><circle cx="10" cy="20" r="1" fill="currentColor"/><circle cx="17" cy="20" r="1" fill="currentColor"/></svg></div>
            <h2 className="mt-5 text-xl font-extrabold text-[#17283d]">Your cart is empty</h2>
            <p className="mt-2 text-sm text-slate-500">Find the right battery for your next journey.</p>
            <Link to="/products" data-testid="continue-shopping-empty" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17283d] px-6 text-sm font-bold text-white transition hover:bg-[#f16a3b]">Continue Shopping</Link>
          </section>
        ) : (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <section aria-label="Cart items" className="rounded-3xl border border-slate-200 bg-white px-5 shadow-sm sm:px-6">
              {items.map((item) => <CartItemRow key={item.product.id} item={item} onIncrease={() => increaseQuantity(item.product.id)} onDecrease={() => decreaseQuantity(item.product.id)} onRemove={() => removeItem(item.product.id)} />)}
              <Link to="/products" data-testid="continue-shopping" className="mb-5 inline-flex text-sm font-bold text-[#f16a3b] hover:text-[#d75024]">← Continue Shopping</Link>
            </section>
            <aside data-testid="cart-summary" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#17283d]">Order summary</h2>
              <div className="mt-5 flex justify-between border-b border-slate-100 pb-4 text-sm text-slate-600"><span>Items ({items.reduce((count, item) => count + item.quantity, 0)})</span><span>{formatPrice(total)}</span></div>
              <div className="mt-4 flex justify-between text-base font-extrabold text-[#17283d]"><span>Total</span><span data-testid="cart-total">{formatPrice(total)}</span></div>
              <p className="mt-4 text-xs leading-5 text-slate-400">Taxes and delivery details will be confirmed before checkout.</p>
              <Link to="/checkout" data-testid="proceed-to-checkout" className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#f16a3b] px-5 text-sm font-extrabold text-white transition hover:bg-[#db552a]">Proceed to Checkout</Link>
            </aside>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}

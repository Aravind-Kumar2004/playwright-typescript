import { Link } from 'react-router-dom'
import { CartItemRow } from '../../components/CartItemRow'
import { useCart } from '../../context/CartContext'
import { useAdminData } from '../../context/AdminDataContext'

const money = (value: number) => `₹${value.toLocaleString('en-IN')}`

export function DealerCartPage() {
  const { items, total, increaseQuantity, decreaseQuantity, removeItem } = useCart()
  const { products } = useAdminData()
  return <div data-testid="dealer-cart-page"><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Wholesale selection</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">My Cart</h1>
    {items.length === 0 ? <section data-testid="dealer-empty-cart" className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center"><h2 className="text-xl font-extrabold text-[#17283d]">Your dealer cart is empty</h2><p className="mt-2 text-sm text-slate-500">Browse the wholesale catalogue to add products.</p><Link to="/dealer/products" data-testid="dealer-continue-shopping" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-5 text-sm font-bold text-white hover:bg-[#f16a3b]">Continue shopping</Link></section> : <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]"><section className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6">{items.map((item) => <CartItemRow key={item.product.id} item={{ ...item, product: products.find((product) => product.id === item.product.id) ?? item.product }} onIncrease={() => increaseQuantity(item.product.id)} onDecrease={() => decreaseQuantity(item.product.id)} onRemove={() => removeItem(item.product.id)} />)}<Link to="/dealer/products" className="mb-5 inline-flex text-sm font-bold text-[#f16a3b]">← Continue shopping</Link></section><aside data-testid="dealer-cart-summary" className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-[#17283d]">Wholesale order summary</h2><div className="mt-4 flex justify-between border-b border-slate-100 pb-4 text-sm text-slate-500"><span>Items ({items.reduce((sum, item) => sum + item.quantity, 0)})</span><span>{money(total)}</span></div><div className="mt-4 flex justify-between font-extrabold text-[#17283d]"><span>Total</span><span data-testid="dealer-cart-total">{money(total)}</span></div><Link to="/checkout" data-testid="dealer-checkout" className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#f16a3b] px-5 text-sm font-extrabold text-white hover:bg-[#db552a]">Continue to Checkout</Link></aside></div>}
  </div>
}

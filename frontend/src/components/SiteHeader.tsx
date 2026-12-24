import { Brand } from './Brand'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { NotificationBell } from './NotificationBell'

const navigation = [
  { label: 'Products', href: '/products' },
  { label: 'Why AutoVolt', href: '#why-autovolt' },
  { label: 'Our reach', href: '#our-reach' },
]

export function SiteHeader() {
  const { itemCount } = useCart()
  const { user, logout } = useAuth()
  const productsPath = user?.role === 'DEALER' && user.dealerStatus === 'APPROVED' ? '/dealer/products' : '/products'
  return (
    <header className="border-b border-slate-200/70 bg-white/80">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-5 py-4 sm:px-8 lg:px-10">
        <Brand />
        <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
          {navigation.map((item) => (
            item.href.startsWith('/') ? (
              <Link key={item.href} to={item.label === 'Products' ? productsPath : item.href} className="text-sm font-semibold text-slate-600 transition hover:text-[#f16a3b]">
                {item.label}
              </Link>
            ) : (
              <a key={item.href} href={item.href} className="text-sm font-semibold text-slate-600 transition hover:text-[#f16a3b]">
                {item.label}
              </a>
            )
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {user ? <>
          <span data-testid="header-user-info" className="hidden max-w-36 truncate text-sm font-semibold text-slate-600 lg:block">{user.fullName}</span>
          {user.role === 'CUSTOMER' && <NotificationBell key={user.id} pagePath="/notifications" testId="customer-notifications" />}
          {user.role === 'CUSTOMER' && <Link to="/orders" data-testid="header-orders-link" className="hidden text-sm font-bold text-slate-600 transition hover:text-[#f16a3b] sm:inline-flex">My Orders</Link>}
          <button type="button" data-testid="logout-button" onClick={logout} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-slate-600 transition hover:text-[#f16a3b]">Log out</button>
          </> : <>
          <Link to="/login" data-testid="header-login-link" className="hidden text-sm font-bold text-slate-600 hover:text-[#f16a3b] sm:inline-flex">Log in</Link>
          <Link to="/register" data-testid="header-register-link" className="hidden text-sm font-bold text-slate-600 hover:text-[#f16a3b] sm:inline-flex">Register</Link>
          </>}
          <Link to="/cart" data-testid="header-cart-link" aria-label={`Shopping cart, ${itemCount} items`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#17283d] transition hover:border-[#f16a3b]">
            Cart <span data-testid="cart-count" className="grid min-w-6 place-items-center rounded-full bg-[#f16a3b] px-1.5 py-0.5 text-xs text-white">{itemCount}</span>
          </Link>
          <Link to={productsPath} data-testid="header-products-link" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17283d] px-5 text-sm font-bold text-white transition hover:bg-[#263e59] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f16a3b]">Browse batteries</Link>
        </div>
      </div>
    </header>
  )
}

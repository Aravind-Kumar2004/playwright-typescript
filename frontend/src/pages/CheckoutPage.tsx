import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { FormField } from '../components/FormField'
import { SiteFooter } from '../components/SiteFooter'
import { SiteHeader } from '../components/SiteHeader'
import { useCart } from '../context/CartContext'
import type { DeliveryAddress, SampleOrder } from '../data/orders'
import { useAuth } from '../context/AuthContext'
import { apiClient } from '../lib/api'
import { fetchProductById, toCartProduct } from '../lib/products'

type AddressErrors = Partial<Record<keyof DeliveryAddress, string>>

interface PlaceOrderResponse {
  success: boolean
  data: {
    order: {
      orderNumber: string
      totalAmount: string | number
      paymentMethod: 'CASH_ON_DELIVERY'
      paymentStatus: 'PENDING'
      paymentDate: string | null
      transactionReference: string | null
      orderStatus: string
      createdAt: string
      items: Array<{ productId: string; quantity: number; unitPrice: string | number }>
    }
  }
}

const initialAddress: DeliveryAddress = { fullName: '', phone: '', email: '', address: '', city: '', district: '', state: '', pinCode: '' }
const formatPrice = (price: number) => `₹${price.toLocaleString('en-IN')}`

function validateAddress(address: DeliveryAddress): AddressErrors {
  const errors: AddressErrors = {}
  for (const [field, value] of Object.entries(address) as [keyof DeliveryAddress, string][]) {
    if (!value.trim()) errors[field] = 'This field is required.'
  }
  if (address.phone && !/^[6-9]\d{9}$/.test(address.phone.trim())) errors.phone = 'Enter a valid 10-digit Indian mobile number.'
  if (address.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email.trim())) errors.email = 'Enter a valid email address.'
  if (address.pinCode && !/^[1-9]\d{5}$/.test(address.pinCode.trim())) errors.pinCode = 'Enter a valid 6-digit Indian PIN code.'
  return errors
}

export function CheckoutPage() {
  const { items, total, clearCart, refreshItem } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [address, setAddress] = useState(initialAddress)
  const [errors, setErrors] = useState<AddressErrors>({})
  const [submissionError, setSubmissionError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user?.role === 'DEALER' && user.dealerStatus !== 'APPROVED') return <Navigate to={user.dealerStatus === 'PENDING' ? '/dealer/pending-approval' : '/dealer/account-status'} replace />

  if (items.length === 0) {
    return <div className="min-h-screen overflow-hidden"><SiteHeader /><main className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10"><section data-testid="checkout-empty-cart" className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center"><h1 className="text-2xl font-extrabold text-[#17283d]">Your cart is empty</h1><p className="mt-2 text-slate-500">Add products before continuing to checkout.</p><Link to="/products" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#17283d] px-6 text-sm font-bold text-white">Browse batteries</Link></section></main><SiteFooter /></div>
  }

  function updateField(field: keyof DeliveryAddress, value: string) {
    setAddress((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateAddress(address)
    setErrors(nextErrors)
    setSubmissionError('')
    if (Object.keys(nextErrors).length > 0) return
    if (!user || (user.role !== 'CUSTOMER' && user.role !== 'DEALER')) {
      setSubmissionError('Sign in with a customer or approved dealer account to place this order.')
      return
    }
    setSubmitting(true)
    try {
      const liveProducts = await Promise.all(items.map((item) => fetchProductById(item.product.id)))
      const liveById = new Map(liveProducts.map((product) => [product.id, product]))
      for (const product of liveProducts) {
        const unitPrice = user.role === 'DEALER' ? product.wholesalePrice : product.retailPrice
        if (unitPrice !== undefined) refreshItem(toCartProduct(product), unitPrice)
      }

      const unavailable = items.find((item) => {
        const product = liveById.get(item.product.id)
        return !product || !product.active || item.quantity > product.stock
      })
      if (unavailable) {
        setSubmissionError(`${unavailable.product.name} does not have enough stock for the requested quantity. Update the quantity and try again.`)
        return
      }
      if (liveProducts.some((product) => (user.role === 'DEALER' ? product.wholesalePrice : product.retailPrice) === undefined)) {
        setSubmissionError('The correct price is unavailable for your account. Refresh the catalogue and try again.')
        return
      }

      const { data } = await apiClient.post<PlaceOrderResponse>('/orders', {
        items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        paymentMethod: 'CASH_ON_DELIVERY',
      })
      const placedOrder = data.data.order
      const order: SampleOrder = {
        orderNumber: placedOrder.orderNumber,
        items: placedOrder.items.map((line) => {
          const product = liveById.get(line.productId)!
          return { product: toCartProduct(product), quantity: line.quantity, unitPrice: Number(line.unitPrice) }
        }),
        subtotal: Number(placedOrder.totalAmount),
        total: Number(placedOrder.totalAmount),
        deliveryAddress: { ...address },
        paymentMethod: 'Cash on Delivery',
        paymentStatus: placedOrder.paymentStatus,
        paymentDate: placedOrder.paymentDate,
        transactionReference: placedOrder.transactionReference,
        status: 'Pending',
        customerRole: user.role,
        customerId: user.id,
        createdAt: placedOrder.createdAt,
      }
      try {
        sessionStorage.setItem('autovolt-last-order', JSON.stringify(order))
      } catch {
        // Confirmation still works for this navigation if browser storage is unavailable.
      }
      clearCart()
      navigate('/order-success', { state: { orderNumber: order.orderNumber, order } })
    } catch (error: unknown) {
      if (axios.isAxiosError<{ message?: string; code?: string }>(error)) {
        const status = error.response?.status
        const code = error.response?.data?.code
        if (code === 'INSUFFICIENT_STOCK' || status === 409) {
          setSubmissionError(error.response?.data?.message ?? 'Stock changed while placing your order. Review quantities and try again.')
        } else if (status === 401 || status === 403) {
          setSubmissionError('Sign in with an approved customer or dealer account to place this order.')
        } else if (status === 404) {
          setSubmissionError('One or more products are no longer available. Remove them from your cart and try again.')
        } else {
          setSubmissionError(error.response?.data?.message ?? 'We could not place your order. Your cart is still available; please try again.')
        }
      } else {
        setSubmissionError('We could not place your order. Your cart is still available; please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const fields: { field: keyof DeliveryAddress; label: string; type?: string; autoComplete?: string; inputMode?: 'text' | 'tel' | 'email' | 'numeric' }[] = [
    { field: 'fullName', label: 'Full name', autoComplete: 'name' },
    { field: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'tel', inputMode: 'tel' },
    { field: 'email', label: 'Email', type: 'email', autoComplete: 'email', inputMode: 'email' },
    { field: 'address', label: 'Address', autoComplete: 'street-address' },
    { field: 'city', label: 'City', autoComplete: 'address-level2' },
    { field: 'district', label: 'District', autoComplete: 'address-level3' },
    { field: 'state', label: 'State', autoComplete: 'address-level1' },
    { field: 'pinCode', label: 'PIN code', autoComplete: 'postal-code', inputMode: 'numeric' },
  ]

  return (
    <div className="min-h-screen overflow-hidden"><SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f16a3b]">Almost there</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[#17283d] sm:text-5xl">Checkout</h1>
        <form onSubmit={handleSubmit} noValidate className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-extrabold text-[#17283d]">Delivery details</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {fields.map(({ field, label, ...props }) => <div key={field} className={field === 'address' ? 'sm:col-span-2' : ''}><FormField label={label} name={field} value={address[field]} onChange={(event) => updateField(field, event.target.value)} error={errors[field]} testId={`checkout-${field}`} required {...props} /></div>)}
              </div>
            </section>
            <section data-testid="checkout-payment-method" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-extrabold text-[#17283d]">Payment method</h2>
              <div className="mt-4 rounded-2xl border border-[#f16a3b] bg-orange-50/50 p-4"><p className="text-sm font-bold text-[#17283d]">Cash on Delivery (COD)</p><p className="mt-1 text-xs text-slate-500">Pay in cash when your order is delivered.</p><span data-testid="checkout-cod-selected" className="sr-only">Selected by default</span></div>
            </section>
          </div>
          <aside data-testid="checkout-order-summary" className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold text-[#17283d]">Order summary</h2>
            <div className="mt-4 divide-y divide-slate-100">{items.map((item) => { const unitPrice = item.unitPrice ?? item.product.retailPrice; return <div key={item.product.id} data-testid={`checkout-item-${item.product.id}`} className="py-3"><div className="flex justify-between gap-3 text-sm"><span className="font-semibold text-slate-600">{item.product.name} <span className="text-slate-400">× {item.quantity}</span></span><span className="shrink-0 font-bold text-[#17283d]">{formatPrice(unitPrice * item.quantity)}</span></div><p className="mt-1 text-xs text-slate-400">{item.quantity} × {formatPrice(unitPrice)} each</p></div>})}</div>
            <div className="mt-2 flex justify-between border-t border-slate-100 pt-4 text-sm text-slate-600"><span>Subtotal</span><span data-testid="checkout-subtotal">{formatPrice(total)}</span></div>
            <div className="mt-3 flex justify-between text-base font-extrabold text-[#17283d]"><span>Total</span><span data-testid="checkout-total">{formatPrice(total)}</span></div>
            <p className="mt-3 text-xs text-slate-400">Delivery is included. Pay in cash when your order is delivered.</p>
            {user?.role !== 'CUSTOMER' && user?.role !== 'DEALER' && <p data-testid="checkout-auth-required" className="mt-4 text-sm text-slate-500">You’ll need to <Link to="/login" className="font-bold text-[#f16a3b]">sign in</Link> before placing your order.</p>}
            {submissionError && <p data-testid="checkout-submit-error" role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{submissionError}</p>}
            <button type="submit" data-testid="place-order" disabled={submitting} className="mt-5 min-h-12 w-full rounded-full bg-[#f16a3b] px-5 text-sm font-extrabold text-white transition hover:bg-[#db552a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17283d] disabled:cursor-wait disabled:opacity-60">{submitting ? 'Checking stock and placing order…' : 'Place Order'}</button>
            <Link to="/cart" className="mt-4 block text-center text-sm font-bold text-slate-500 hover:text-[#f16a3b]">Back to cart</Link>
          </aside>
        </form>
      </main><SiteFooter />
    </div>
  )
}

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { BatteryProduct } from '../data/products'
import { useAuth } from './AuthContext'

export interface CartItem {
  product: BatteryProduct
  quantity: number
  unitPrice?: number
}

interface CartContextValue {
  items: CartItem[]
  itemCount: number
  total: number
  addItem: (product: BatteryProduct, unitPrice?: number, quantity?: number) => void
  increaseQuantity: (productId: string) => void
  decreaseQuantity: (productId: string) => void
  removeItem: (productId: string) => void
  refreshItem: (product: BatteryProduct, unitPrice: number) => void
  clearCart: () => void
}

const CART_STORAGE_KEY = 'autovolt-cart'
const CartContext = createContext<CartContextValue | undefined>(undefined)

function loadCart(storageKey: string): CartItem[] {
  try {
    const stored = localStorage.getItem(storageKey)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is CartItem => {
      if (!item || typeof item !== 'object') return false
      const cartItem = item as Partial<CartItem>
      return Boolean(cartItem.product && typeof cartItem.product.id === 'string' && Number.isInteger(cartItem.quantity) && cartItem.quantity! > 0 && cartItem.quantity! <= cartItem.product.stock)
    })
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const storageKey = user?.role === 'DEALER' ? `autovolt-dealer-cart-${user.id}` : CART_STORAGE_KEY
  return <CartState key={storageKey} storageKey={storageKey}>{children}</CartState>
}

function CartState({ children, storageKey }: { children: ReactNode; storageKey: string }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCart(storageKey))

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(items))
  }, [items, storageKey])

  function addItem(product: BatteryProduct, unitPrice = product.retailPrice, requestedQuantity = 1) {
    setItems((current) => {
      const existing = current.find((item) => item.product.id === product.id)
      const quantity = Math.min(Math.max(1, Math.floor(requestedQuantity)), product.stock - (existing?.quantity ?? 0))
      if (quantity < 1) return current
      return existing
        ? current.map((item) => item.product.id === product.id ? { ...item, product, unitPrice, quantity: item.quantity + quantity } : item)
        : [...current, { product, unitPrice, quantity }]
    })
  }

  function increaseQuantity(productId: string) {
    setItems((current) => current.map((item) => {
      const stock = item.product.stock
      return item.product.id === productId && item.quantity < stock ? { ...item, quantity: item.quantity + 1 } : item
    }))
  }

  function refreshItem(product: BatteryProduct, unitPrice: number) {
    setItems((current) => current.map((item) => item.product.id === product.id ? { ...item, product, unitPrice } : item))
  }

  function decreaseQuantity(productId: string) {
    setItems((current) => current.map((item) => item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item).filter((item) => item.quantity > 0))
  }

  function removeItem(productId: string) {
    setItems((current) => current.filter((item) => item.product.id !== productId))
  }

  function clearCart() {
    setItems([])
  }

  const value = useMemo(() => ({
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + (item.unitPrice ?? item.product.retailPrice) * item.quantity, 0),
    addItem,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    refreshItem,
    clearCart,
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within a CartProvider')
  return context
}

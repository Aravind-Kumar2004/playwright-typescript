import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { products as sampleProducts, type BatteryProduct } from '../data/products'
import { loadOrders, persistOrders, type OrderStatus, type SampleOrder } from '../data/orders'

const PRODUCTS_KEY = 'autovolt-admin-products'
const AdminDataContext = createContext<{
  products: BatteryProduct[]
  orders: SampleOrder[]
  saveProduct: (product: BatteryProduct) => void
  addProduct: (product: BatteryProduct) => void
  setProductActive: (productId: string, active: boolean) => void
  updateStock: (productId: string, stock: number) => void
  updateOrderStatus: (orderNumber: string, status: OrderStatus) => void
  refreshOrders: () => void
} | undefined>(undefined)

function loadProducts(): BatteryProduct[] {
  try {
    const stored = localStorage.getItem(PRODUCTS_KEY)
    if (!stored) return sampleProducts
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return sampleProducts
    return parsed.map((product) => ({
      ...product,
      wholesalePrice: typeof product.wholesalePrice === 'number' ? product.wholesalePrice : Math.round(product.retailPrice * 0.9),
      active: typeof product.active === 'boolean' ? product.active : true,
    })) as BatteryProduct[]
  } catch {
    return sampleProducts
  }
}

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<BatteryProduct[]>(loadProducts)
  const [orders, setOrders] = useState<SampleOrder[]>(loadOrders)

  useEffect(() => localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products)), [products])

  function saveProduct(product: BatteryProduct) {
    setProducts((current) => current.map((item) => item.id === product.id ? product : item))
  }

  function addProduct(product: BatteryProduct) {
    setProducts((current) => [product, ...current])
  }

  function setProductActive(productId: string, active: boolean) {
    setProducts((current) => current.map((item) => item.id === productId ? { ...item, active } : item))
  }

  function updateStock(productId: string, stock: number) {
    if (!Number.isInteger(stock) || stock < 0) return
    setProducts((current) => current.map((item) => item.id === productId ? { ...item, stock } : item))
  }

  function updateOrderStatus(orderNumber: string, status: OrderStatus) {
    setOrders((current) => {
      const next = current.map((order) => order.orderNumber === orderNumber ? { ...order, status } : order)
      persistOrders(next)
      return next
    })
  }

  function refreshOrders() {
    setOrders(loadOrders())
  }

  const value = useMemo(() => ({ products, orders, saveProduct, addProduct, setProductActive, updateStock, updateOrderStatus, refreshOrders }), [products, orders])
  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>
}

export function useAdminData() {
  const context = useContext(AdminDataContext)
  if (!context) throw new Error('useAdminData must be used within an AdminDataProvider')
  return context
}

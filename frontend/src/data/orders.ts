import type { CartItem } from '../context/CartContext'

export type PaymentMethod = 'Cash on Delivery'
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED'
export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'

export interface DeliveryAddress {
  fullName: string
  phone: string
  email: string
  address: string
  city: string
  district: string
  state: string
  pinCode: string
}

export interface SampleOrder {
  orderNumber: string
  items: CartItem[]
  subtotal: number
  total: number
  deliveryAddress: DeliveryAddress
  paymentMethod: PaymentMethod
  paymentStatus?: PaymentStatus
  paymentDate?: string | null
  transactionReference?: string | null
  status: OrderStatus
  createdAt: string
  customerRole?: 'CUSTOMER' | 'DEALER'
  customerId?: string
}

const ORDERS_STORAGE_KEY = 'autovolt-orders'

export function loadOrders(): SampleOrder[] {
  try {
    const stored = localStorage.getItem(ORDERS_STORAGE_KEY)
    const parsed: unknown = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed as SampleOrder[] : []
  } catch {
    return []
  }
}

export function saveOrder(order: SampleOrder) {
  const orders = loadOrders()
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify([order, ...orders]))
}

export function persistOrders(orders: SampleOrder[]) {
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders))
}

export function findOrder(orderNumber: string) {
  return loadOrders().find((order) => order.orderNumber === orderNumber)
}

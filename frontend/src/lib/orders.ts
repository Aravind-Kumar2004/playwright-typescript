import { apiClient } from './api'

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const
export type ApiOrderStatus = typeof ORDER_STATUSES[number]
export type ApiPaymentMethod = 'CASH_ON_DELIVERY' | 'UPI'
export type ApiPaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED'

export interface ApiOrderItem {
  id: string
  productId: string
  quantity: number
  unitPrice: string | number
  subtotal: string | number
  product: { id: string; name: string; brand: string; modelNumber: string }
}

export interface ApiOrder {
  id: string
  orderNumber: string
  userId: string
  totalAmount: string | number
  paymentMethod: ApiPaymentMethod
  paymentStatus: ApiPaymentStatus
  transactionReference: string | null
  paymentDate: string | null
  orderStatus: ApiOrderStatus
  createdAt: string
  updatedAt?: string
  items: ApiOrderItem[]
  user?: { id: string; name: string; email: string; role: 'CUSTOMER' | 'DEALER' | 'ADMIN' }
}

interface ApiEnvelope<T> {
  success: boolean
  message?: string
  data: T
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

export interface OrderPage {
  orders: ApiOrder[]
  page: number
  totalPages: number
  total: number
}

export async function fetchOrderDetails(orderId: string, signal?: AbortSignal): Promise<ApiOrder> {
  const { data } = await apiClient.get<ApiEnvelope<{ order: ApiOrder }>>(`/orders/${encodeURIComponent(orderId)}`, { signal })
  return data.data.order
}

export async function fetchMyOrderHistory(page = 1, limit = 10, signal?: AbortSignal): Promise<OrderPage> {
  const { data } = await apiClient.get<ApiEnvelope<Array<Pick<ApiOrder, 'id' | 'orderNumber' | 'totalAmount' | 'orderStatus' | 'paymentStatus' | 'createdAt'>>>>('/orders/my-orders', {
    params: { page, limit },
    signal,
  })
  const orders = await Promise.all(data.data.map((summary) => fetchOrderDetails(summary.id, signal)))
  return {
    orders,
    page: data.pagination?.page ?? page,
    totalPages: data.pagination?.totalPages ?? 1,
    total: data.pagination?.total ?? orders.length,
  }
}

export async function fetchAdminOrders(options: { page?: number; limit?: number; status?: ApiOrderStatus; signal?: AbortSignal } = {}): Promise<OrderPage> {
  const page = options.page ?? 1
  const limit = options.limit ?? 20
  const { data } = await apiClient.get<ApiEnvelope<ApiOrder[]>>('/orders', {
    params: { page, limit, ...(options.status && { status: options.status }) },
    signal: options.signal,
  })
  return {
    orders: data.data,
    page: data.pagination?.page ?? page,
    totalPages: data.pagination?.totalPages ?? 1,
    total: data.pagination?.total ?? data.data.length,
  }
}

export async function setOrderStatus(orderId: string, status: ApiOrderStatus): Promise<ApiOrder> {
  const { data } = await apiClient.patch<ApiEnvelope<{ order: ApiOrder }>>(`/orders/${encodeURIComponent(orderId)}/status`, { status })
  return data.data.order
}

export async function recordCodPayment(orderId: string, transactionReference?: string): Promise<ApiOrder> {
  const { data } = await apiClient.patch<ApiEnvelope<{ order: ApiOrder }>>(`/orders/${encodeURIComponent(orderId)}/payment`, {
    status: 'PAID',
    ...(transactionReference && { transactionReference }),
  })
  return data.data.order
}

export function orderStatusLabel(status: ApiOrderStatus): string {
  return status.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function orderErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'isAxiosError' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    if (response?.data?.message) return response.data.message
  }
  return fallback
}

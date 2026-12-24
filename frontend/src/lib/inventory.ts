import { apiClient } from './api'

// The endpoint matches quantities below the supplied threshold, so six means
// the existing business rule of five units or fewer.
export const LOW_STOCK_THRESHOLD = 6

interface ApiEnvelope<T> {
  success: boolean
  message?: string
  data: T
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

export interface InventoryProduct {
  id: string
  name: string
  brand: string
  modelNumber: string
  category: { id: string; name: string }
  isActive: boolean
}

export interface InventoryItem {
  id: string | null
  productId: string
  quantity: number
  updatedAt: string
  product: InventoryProduct
}

export type InventoryAdjustmentType = 'SET' | 'ADD' | 'REMOVE'

export interface InventoryTransaction {
  id: string
  productId: string
  adjustmentType: InventoryAdjustmentType
  quantity: number
  previousStock: number
  newStock: number
  reason: string
  createdAt: string
  admin?: { id: string; name: string; email: string }
}

export interface LowStockResult {
  threshold: number
  inventory: InventoryItem[]
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const limit = 100
  const first = await apiClient.get<ApiEnvelope<InventoryItem[]>>('/inventory', { params: { page: 1, limit } })
  const inventory = [...first.data.data]
  const totalPages = first.data.pagination?.totalPages ?? 1
  for (let page = 2; page <= totalPages; page += 1) {
    const { data } = await apiClient.get<ApiEnvelope<InventoryItem[]>>('/inventory', { params: { page, limit } })
    inventory.push(...data.data)
  }
  return inventory
}

export async function fetchLowStock(): Promise<LowStockResult> {
  const { data } = await apiClient.get<ApiEnvelope<LowStockResult>>('/inventory/low-stock', {
    params: { threshold: LOW_STOCK_THRESHOLD },
  })
  return data.data
}

export async function setInventoryQuantity(productId: string, quantity: number): Promise<InventoryItem> {
  const { data } = await apiClient.put<ApiEnvelope<{ inventory: InventoryItem }>>(
    `/inventory/${encodeURIComponent(productId)}`,
    { quantity },
  )
  return data.data.inventory
}

export async function adjustInventory(
  productId: string,
  adjustmentType: Exclude<InventoryAdjustmentType, 'SET'>,
  quantity: number,
  reason: string,
): Promise<InventoryItem> {
  const { data } = await apiClient.patch<ApiEnvelope<{ inventory: InventoryItem }>>(
    `/inventory/${encodeURIComponent(productId)}/adjust`,
    { adjustmentType, quantity, reason },
  )
  return data.data.inventory
}

export async function fetchInventoryHistory(productId: string): Promise<InventoryTransaction[]> {
  const { data } = await apiClient.get<ApiEnvelope<{ transactions: InventoryTransaction[] }>>(
    `/inventory/${encodeURIComponent(productId)}/history`,
  )
  return data.data.transactions
}

export function inventoryErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'isAxiosError' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    if (response?.data?.message) return response.data.message
  }
  return fallback
}

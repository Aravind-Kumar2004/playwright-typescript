import type { BatteryProduct, ProductCategory } from '../data/products'
import { apiClient } from './api'

export interface ProductCategoryRecord {
  id: string
  name: ProductCategory
}

interface ProductApiRecord {
  id: string
  name: string
  brand: string
  modelNumber: string
  description: string | null
  voltage: number
  capacityAh: string | number
  retailPrice?: string | number
  wholesalePrice?: string | number
  category: { id: string; name: string }
  inventory: { quantity: number }
  isActive: boolean
}

interface ApiEnvelope<T> {
  success: boolean
  message?: string
  data: T
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

export interface CatalogueProduct {
  id: string
  name: string
  brand: string
  model: string
  description: string
  categoryId: string
  category: ProductCategory
  voltage: number
  capacityAh: number
  retailPrice?: number
  wholesalePrice?: number
  stock: number
  active: boolean
  image: string
  imageAlt: string
}

export interface CataloguePage {
  products: CatalogueProduct[]
  page: number
  total: number
  totalPages: number
}

const categoryImages: Record<string, string> = {
  'Car Batteries': 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=900&q=85',
  'Bike Batteries': 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=85',
  'Truck Batteries': 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=900&q=85',
}

function toCatalogueProduct(product: ProductApiRecord): CatalogueProduct {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    model: product.modelNumber,
    description: product.description ?? '',
    categoryId: product.category.id,
    category: product.category.name as ProductCategory,
    voltage: product.voltage,
    capacityAh: Number(product.capacityAh),
    ...(product.retailPrice !== undefined && { retailPrice: Number(product.retailPrice) }),
    ...(product.wholesalePrice !== undefined && { wholesalePrice: Number(product.wholesalePrice) }),
    stock: product.inventory.quantity,
    active: product.isActive,
    image: categoryImages[product.category.name] ?? categoryImages['Car Batteries'],
    imageAlt: `${product.category.name} product image`,
  }
}

export async function fetchProductById(productId: string): Promise<CatalogueProduct> {
  const { data } = await apiClient.get<ApiEnvelope<{ product: ProductApiRecord }>>(`/products/${encodeURIComponent(productId)}`)
  return toCatalogueProduct(data.data.product)
}

export function toCartProduct(product: CatalogueProduct): BatteryProduct {
  const displayedPrice = product.wholesalePrice ?? product.retailPrice ?? 0
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    model: product.model,
    category: product.category,
    voltage: product.voltage,
    capacityAh: product.capacityAh,
    retailPrice: product.retailPrice ?? displayedPrice,
    wholesalePrice: product.wholesalePrice ?? displayedPrice,
    stock: product.stock,
    active: product.active,
    image: product.image,
    imageAlt: product.imageAlt,
  }
}

export async function fetchProductCategories(signal?: AbortSignal): Promise<ProductCategoryRecord[]> {
  const { data } = await apiClient.get<ApiEnvelope<{ categories: ProductCategoryRecord[] }>>('/categories', { signal })
  return data.data.categories
}

export async function fetchProductPage(options: { search: string; categoryId?: string; page: number; signal?: AbortSignal }): Promise<CataloguePage> {
  const { data } = await apiClient.get<ApiEnvelope<ProductApiRecord[]>>('/products', {
    params: { page: options.page, limit: 100, ...(options.search && { search: options.search }), ...(options.categoryId && { categoryId: options.categoryId }) },
    signal: options.signal,
  })
  return {
    products: data.data.map(toCatalogueProduct),
    page: data.pagination?.page ?? options.page,
    total: data.pagination?.total ?? data.data.length,
    totalPages: data.pagination?.totalPages ?? 1,
  }
}

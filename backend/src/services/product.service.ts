import { Prisma, type UserRole } from '@prisma/client'
import { prisma } from '../config/database.js'
import { AppError } from '../utils/appError.js'

export const productRelations = {
  category: { select: { id: true, name: true } },
  inventory: { select: { quantity: true } },
} satisfies Prisma.ProductInclude

export type ProductWithDetails = Prisma.ProductGetPayload<{ include: typeof productRelations }>

export interface ProductFilters {
  search?: string
  categoryId?: string
  page: number
  limit: number
}

export interface ProductInput {
  name: string
  brand: string
  modelNumber: string
  description: string | null
  voltage: number
  capacityAh: string
  retailPrice: string
  wholesalePrice: string
  categoryId: string
}

export function shapeProduct(product: ProductWithDetails, role?: UserRole) {
  const { retailPrice, wholesalePrice, inventory, ...details } = product
  const available = { ...details, inventory: { quantity: inventory?.quantity ?? 0 } }
  if (role === 'ADMIN') return { ...available, retailPrice, wholesalePrice }
  if (role === 'DEALER') return { ...available, wholesalePrice }
  return { ...available, retailPrice }
}

export async function listProducts(filters: ProductFilters) {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(filters.categoryId && { categoryId: filters.categoryId }),
    ...(filters.search && {
      OR: [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { brand: { contains: filters.search, mode: 'insensitive' } },
        { modelNumber: { contains: filters.search, mode: 'insensitive' } },
      ],
    }),
  }
  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productRelations,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.product.count({ where }),
  ])
  return { products, total }
}

export async function getProductById(id: string): Promise<ProductWithDetails> {
  const product = await prisma.product.findFirst({ where: { id, isActive: true }, include: productRelations })
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  return product
}

export async function createProduct(input: ProductInput): Promise<ProductWithDetails> {
  const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })
  if (!category) throw new AppError(422, 'CATEGORY_NOT_FOUND', 'The selected category does not exist.')
  try {
    return await prisma.product.create({
      data: {
        ...input,
        isActive: true,
        inventory: { create: { quantity: 0 } },
      },
      include: productRelations,
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'MODEL_NUMBER_ALREADY_EXISTS', 'A product with this model number already exists.')
    }
    throw error
  }
}

export async function updateProduct(id: string, input: Partial<ProductInput>): Promise<ProductWithDetails> {
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true, retailPrice: true, wholesalePrice: true } })
  if (!existing) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  const retailPrice = Number(input.retailPrice ?? existing.retailPrice)
  const wholesalePrice = Number(input.wholesalePrice ?? existing.wholesalePrice)
  if (wholesalePrice > retailPrice) {
    throw new AppError(422, 'VALIDATION_ERROR', 'Wholesale price cannot be greater than retail price.')
  }
  if (input.categoryId) {
    const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } })
    if (!category) throw new AppError(422, 'CATEGORY_NOT_FOUND', 'The selected category does not exist.')
  }
  try {
    return await prisma.product.update({ where: { id }, data: input, include: productRelations })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'MODEL_NUMBER_ALREADY_EXISTS', 'A product with this model number already exists.')
    }
    throw error
  }
}

export async function deactivateProduct(id: string): Promise<void> {
  const result = await prisma.product.updateMany({ where: { id, isActive: true }, data: { isActive: false } })
  if (result.count === 0) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Active product not found.')
}

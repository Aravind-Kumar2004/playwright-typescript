import { InventoryAdjustmentType, Prisma } from '@prisma/client'
import { prisma } from '../config/database.js'
import { AppError } from '../utils/appError.js'

const inventoryInclude = {
  inventory: true,
  category: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude

type ProductInventory = Prisma.ProductGetPayload<{ include: typeof inventoryInclude }>

export interface InventoryFilters {
  search?: string
  page: number
  limit: number
}

export interface StockChangeInput {
  productId: string
  adjustmentType: InventoryAdjustmentType
  quantity: number
  reason: string
  createdBy: string
}

export function shapeInventory(product: ProductInventory) {
  return {
    id: product.inventory?.id ?? null,
    productId: product.id,
    quantity: product.inventory?.quantity ?? 0,
    updatedAt: product.inventory?.updatedAt ?? product.updatedAt,
    product: {
      id: product.id,
      name: product.name,
      brand: product.brand,
      modelNumber: product.modelNumber,
      category: product.category,
      isActive: product.isActive,
    },
  }
}

function productSearch(search?: string): Prisma.ProductWhereInput {
  return search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { brand: { contains: search, mode: 'insensitive' } },
          { modelNumber: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {}
}

export async function listInventory(filters: InventoryFilters) {
  const where = productSearch(filters.search)
  const [products, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: inventoryInclude,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.product.count({ where }),
  ])
  return { inventory: products.map(shapeInventory), total }
}

export async function getInventoryByProduct(productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId }, include: inventoryInclude })
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  return shapeInventory(product)
}

export async function getLowStock(threshold: number) {
  const stockCondition: Prisma.ProductWhereInput[] = [
    { inventory: { is: { quantity: { lt: threshold } } } },
  ]
  if (threshold > 0) stockCondition.push({ inventory: { is: null } })
  const products = await prisma.product.findMany({
    where: { OR: stockCondition },
    include: inventoryInclude,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  })
  return products.map(shapeInventory)
}

export async function getInventoryHistory(productId: string) {
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } })
  if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')
  return prisma.inventoryTransaction.findMany({
    where: { productId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { createdByUser: { select: { id: true, name: true, email: true, role: true } } },
  }).then((transactions) => transactions.map((transaction) => ({
    ...transaction,
    ...(transaction.createdByUser.role === 'ADMIN' && {
      admin: {
        id: transaction.createdByUser.id,
        name: transaction.createdByUser.name,
        email: transaction.createdByUser.email,
      },
    }),
  })))
}

export async function changeStock(input: StockChangeInput) {
  try {
    return await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({
        where: { id: input.productId },
        select: { id: true },
      })
      if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.')

      const current = await transaction.inventory.findUnique({ where: { productId: input.productId } })
      const previousStock = current?.quantity ?? 0
      let newStock: number
      if (input.adjustmentType === InventoryAdjustmentType.ADD) newStock = previousStock + input.quantity
      else if (input.adjustmentType === InventoryAdjustmentType.REMOVE) newStock = previousStock - input.quantity
      else newStock = input.quantity

      if (newStock < 0) {
        throw new AppError(409, 'INSUFFICIENT_STOCK', 'Stock cannot be reduced below the currently available quantity.')
      }
      if (newStock > 2_147_483_647) {
        throw new AppError(422, 'QUANTITY_OUT_OF_RANGE', 'The resulting stock quantity exceeds the supported range.')
      }

      if (current) {
        const update = await transaction.inventory.updateMany({
          where: { productId: input.productId, quantity: previousStock },
          data: { quantity: newStock },
        })
        if (update.count !== 1) {
          throw new AppError(409, 'INVENTORY_CONCURRENT_UPDATE', 'Inventory changed during this request. Reload the current quantity and retry.')
        }
      } else {
        await transaction.inventory.create({ data: { productId: input.productId, quantity: newStock } })
      }

      const history = await transaction.inventoryTransaction.create({
        data: {
          productId: input.productId,
          adjustmentType: input.adjustmentType,
          quantity: input.quantity,
          previousStock,
          newStock,
          reason: input.reason,
          createdBy: input.createdBy,
        },
      })
      const updated = await transaction.product.findUniqueOrThrow({ where: { id: input.productId }, include: inventoryInclude })
      return { inventory: shapeInventory(updated), transaction: history }
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'INVENTORY_CONCURRENT_UPDATE', 'Inventory changed during this request. Reload the current quantity and retry.')
    }
    throw error
  }
}

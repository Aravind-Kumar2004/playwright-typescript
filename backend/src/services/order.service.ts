import { randomUUID } from 'node:crypto'
import { InventoryAdjustmentType, OrderStatus, PaymentMethod, PaymentStatus, Prisma, type UserRole } from '@prisma/client'
import { prisma } from '../config/database.js'
import { AppError } from '../utils/appError.js'
import { createNotification } from './notification.service.js'

const orderInclude = {
  items: {
    orderBy: { id: 'asc' },
    include: {
      product: { select: { id: true, name: true, brand: true, modelNumber: true } },
    },
  },
} satisfies Prisma.OrderInclude

export type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>

export interface OrderItemRequest {
  productId: string
  quantity: number
}

export interface OrderFilters {
  page: number
  limit: number
  search?: string
  status?: OrderStatus
  dateFrom?: Date
  dateTo?: Date
  userId?: string
}

const validTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
}

const cancellableStatuses: readonly OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING']

function createOrderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  return `AV-${date}-${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`
}

function extendProductInclude(role: UserRole) {
  return role === 'ADMIN'
    ? { ...orderInclude, user: { select: { id: true, name: true, email: true, role: true } } }
    : orderInclude
}

export async function placeOrder(userId: string, role: 'CUSTOMER' | 'DEALER', items: OrderItemRequest[]) {
  const productIds = items.map((item) => item.productId)
  if (new Set(productIds).size !== productIds.length) {
    throw new AppError(422, 'DUPLICATE_ORDER_PRODUCT', 'Each product may appear only once in an order.')
  }

  try {
    return await prisma.$transaction(async (transaction) => {
      const products = await transaction.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: { inventory: true },
      })
      const productMap = new Map(products.map((product) => [product.id, product]))
      const missing = productIds.find((productId) => !productMap.has(productId))
      if (missing) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'One or more requested products do not exist or are unavailable.')

      let totalAmount = new Prisma.Decimal(0)
      const lineItems = items.map((requested) => {
        const product = productMap.get(requested.productId)!
        const inventoryQuantity = product.inventory?.quantity ?? 0
        if (requested.quantity > inventoryQuantity) {
          throw new AppError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for product ${product.modelNumber}.`)
        }
        const unitPrice = role === 'DEALER' ? product.wholesalePrice : product.retailPrice
        const subtotal = unitPrice.mul(requested.quantity)
        totalAmount = totalAmount.plus(subtotal)
        return { requested, product, unitPrice, subtotal, previousStock: inventoryQuantity }
      })
      if (totalAmount.greaterThan('9999999999.99')) {
        throw new AppError(422, 'ORDER_TOTAL_OUT_OF_RANGE', 'The order total exceeds the supported amount.')
      }

      const orderNumber = createOrderNumber()
      const order = await transaction.order.create({
        data: {
          orderNumber,
          userId,
          totalAmount,
          paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
          paymentStatus: PaymentStatus.PENDING,
          orderStatus: OrderStatus.PENDING,
          items: {
            create: lineItems.map(({ requested, product, unitPrice, subtotal }) => ({
              productId: product.id,
              quantity: requested.quantity,
              unitPrice,
              subtotal,
            })),
          },
        },
      })

      for (const { requested, product, previousStock } of lineItems) {
        const stockUpdate = await transaction.inventory.updateMany({
          where: { productId: product.id, quantity: { gte: requested.quantity } },
          data: { quantity: { decrement: requested.quantity } },
        })
        if (stockUpdate.count !== 1) {
          throw new AppError(409, 'INSUFFICIENT_STOCK', `Insufficient stock for product ${product.modelNumber}.`)
        }
        await transaction.inventoryTransaction.create({
          data: {
            productId: product.id,
            adjustmentType: InventoryAdjustmentType.REMOVE,
            quantity: requested.quantity,
            previousStock,
            newStock: previousStock - requested.quantity,
            reason: `Order ${orderNumber} placed`,
            createdBy: userId,
          },
        })
      }

      if (role === 'CUSTOMER') {
        await createNotification(transaction, {
          recipientRole: 'CUSTOMER', userId, type: 'ORDER_PLACED', title: 'Order placed',
          message: `Your order ${orderNumber} was placed successfully.`, entityId: order.id,
        })
      } else {
        await createNotification(transaction, {
          recipientRole: 'DEALER', userId, type: 'NEW_ORDER_RECEIVED', title: 'New order received',
          message: `Your order ${orderNumber} was received.`, entityId: order.id,
        })
      }
      await createNotification(transaction, {
        recipientRole: 'ADMIN', type: 'NEW_ORDER_PLACED', title: 'New order placed',
        message: `Order ${orderNumber} was placed by a ${role.toLowerCase()}.`, entityId: order.id,
      })

      return transaction.order.findUniqueOrThrow({ where: { id: order.id }, include: orderInclude })
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'ORDER_CONFLICT', 'The order could not be completed due to a concurrent update. Please retry.')
    }
    throw error
  }
}

export async function listMyOrders(userId: string, page: number, limit: number) {
  const where: Prisma.OrderWhereInput = { userId }
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        totalAmount: true,
        orderStatus: true,
        paymentMethod: true,
        paymentStatus: true,
        transactionReference: true,
        paymentDate: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.order.count({ where }),
  ])
  return { orders, total }
}

export async function listAllOrders(filters: OrderFilters) {
  const where: Prisma.OrderWhereInput = {
    ...(filters.search && { orderNumber: { contains: filters.search, mode: 'insensitive' } }),
    ...(filters.status && { orderStatus: filters.status }),
    ...(filters.userId && { userId: filters.userId }),
    ...((filters.dateFrom || filters.dateTo) && {
      createdAt: { ...(filters.dateFrom && { gte: filters.dateFrom }), ...(filters.dateTo && { lte: filters.dateTo }) },
    }),
  }
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: extendProductInclude('ADMIN'),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (filters.page - 1) * filters.limit,
      take: filters.limit,
    }),
    prisma.order.count({ where }),
  ])
  return { orders, total }
}

export async function getOrder(orderId: string, requesterId: string, role: UserRole) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: extendProductInclude(role),
  })
  if (!order || (role !== 'ADMIN' && order.userId !== requesterId)) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
  }
  return order
}

export async function changeOrderStatus(orderId: string, nextStatus: OrderStatus, adminId: string) {
  const current = await prisma.order.findUnique({ where: { id: orderId }, select: { orderStatus: true, userId: true, user: { select: { role: true } } } })
  if (!current) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
  if (!validTransitions[current.orderStatus].includes(nextStatus)) {
    throw new AppError(409, 'INVALID_ORDER_STATUS_TRANSITION', `Order cannot transition from ${current.orderStatus} to ${nextStatus}.`)
  }
  if (nextStatus === OrderStatus.CANCELLED) return cancelOrder(orderId, adminId, true)

  const result = await prisma.order.updateMany({
    where: { id: orderId, orderStatus: current.orderStatus },
    data: { orderStatus: nextStatus },
  })
  if (result.count !== 1) throw new AppError(409, 'ORDER_CONCURRENT_UPDATE', 'Order status changed during this request. Reload and retry.')
  const order = await getOrder(orderId, adminId, 'ADMIN')
  const customerEvent: Partial<Record<OrderStatus, { type: string; title: string; message: string }>> = {
    CONFIRMED: { type: 'ORDER_CONFIRMED', title: 'Order confirmed', message: `Your order ${order.orderNumber} has been confirmed.` },
    SHIPPED: { type: 'ORDER_DISPATCHED', title: 'Order dispatched', message: `Your order ${order.orderNumber} has been dispatched.` },
    DELIVERED: { type: 'ORDER_DELIVERED', title: 'Order delivered', message: `Your order ${order.orderNumber} has been delivered.` },
  }
  const event = current.user.role === 'CUSTOMER' ? customerEvent[nextStatus] : {
    type: 'ORDER_STATUS_UPDATED', title: 'Order status updated', message: `Your order ${order.orderNumber} is now ${nextStatus.toLowerCase()}.`,
  }
  if (event) await createNotification(prisma, { recipientRole: current.user.role, userId: current.userId, ...event, entityId: order.id })
  return order
}

export async function markCashOnDeliveryPaid(orderId: string, transactionReference?: string) {
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.order.findUnique({
      where: { id: orderId },
      select: { paymentMethod: true, paymentStatus: true, userId: true, user: { select: { role: true } } },
    })
    if (!existing) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    if (existing.paymentMethod !== PaymentMethod.CASH_ON_DELIVERY) {
      throw new AppError(409, 'PAYMENT_METHOD_NOT_COLLECTABLE', 'Only cash on delivery payments can be marked as collected.')
    }
    if (existing.paymentStatus !== PaymentStatus.PENDING) {
      throw new AppError(409, 'PAYMENT_ALREADY_FINAL', 'This payment is no longer pending.')
    }

    const changed = await transaction.order.updateMany({
      where: { id: orderId, paymentMethod: PaymentMethod.CASH_ON_DELIVERY, paymentStatus: PaymentStatus.PENDING },
      data: {
        paymentStatus: PaymentStatus.PAID,
        transactionReference: transactionReference ?? null,
        paymentDate: new Date(),
      },
    })
    if (changed.count !== 1) {
      throw new AppError(409, 'PAYMENT_CONCURRENT_UPDATE', 'Payment status changed during this request. Reload and retry.')
    }
    const order = await transaction.order.findUniqueOrThrow({ where: { id: orderId }, include: extendProductInclude('ADMIN') })
    await createNotification(transaction, {
      recipientRole: existing.user.role, userId: existing.userId,
      type: existing.user.role === 'CUSTOMER' ? 'COD_PAYMENT_PAID' : 'COD_PAYMENT_UPDATED',
      title: 'COD payment marked as paid', message: `Cash for order ${order.orderNumber} has been collected.`, entityId: order.id,
    })
    return order
  })
}

export async function cancelOrder(orderId: string, requesterId: string, isAdmin: boolean) {
  return prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    })
    if (!order || (!isAdmin && order.userId !== requesterId)) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.')
    }
    if (!cancellableStatuses.includes(order.orderStatus)) {
      throw new AppError(409, 'ORDER_NOT_CANCELLABLE', 'This order can no longer be cancelled.')
    }

    const changed = await transaction.order.updateMany({
      where: { id: order.id, orderStatus: order.orderStatus },
      data: { orderStatus: OrderStatus.CANCELLED },
    })
    if (changed.count !== 1) {
      throw new AppError(409, 'ORDER_CONCURRENT_UPDATE', 'Order status changed during this request. Reload and retry.')
    }

    const owner = await transaction.user.findUniqueOrThrow({ where: { id: order.userId }, select: { role: true } })
    if (owner.role === 'DEALER') {
      await createNotification(transaction, {
        recipientRole: 'DEALER', userId: order.userId, type: 'ORDER_STATUS_UPDATED',
        title: 'Order status updated', message: `Your order ${order.orderNumber} is now cancelled.`, entityId: order.id,
      })
    }

    for (const item of order.items) {
      const inventory = await transaction.inventory.upsert({
        where: { productId: item.productId },
        create: { productId: item.productId, quantity: item.quantity },
        update: { quantity: { increment: item.quantity } },
      })
      const previousStock = inventory.quantity - item.quantity
      await transaction.inventoryTransaction.create({
        data: {
          productId: item.productId,
          adjustmentType: InventoryAdjustmentType.ADD,
          quantity: item.quantity,
          previousStock,
          newStock: inventory.quantity,
          reason: `Order ${order.orderNumber} cancelled; stock restored`,
          createdBy: requesterId,
        },
      })
    }

    return transaction.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude })
  })
}

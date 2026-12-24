import { OrderStatus, PaymentMethod } from '@prisma/client'
import type { RequestHandler } from 'express'
import { cancelOrder, changeOrderStatus, getOrder, listAllOrders, listMyOrders, markCashOnDeliveryPaid, placeOrder } from '../services/order.service.js'
import type { OrderItemRequest } from '../services/order.service.js'

const MAX_PAGE_SIZE = 100
const MAX_QUANTITY = 2_147_483_647

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function routeId(value: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : value
}

function queryText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function validationError(response: Parameters<RequestHandler>[1], errors: Record<string, string>): void {
  response.status(422).json({ success: false, code: 'VALIDATION_ERROR', message: 'Please correct the invalid order fields.', errors })
}

function pagination(request: Parameters<RequestHandler>[0], response: Parameters<RequestHandler>[1]) {
  const pageValue = queryText(request.query.page)
  const limitValue = queryText(request.query.limit)
  const page = pageValue === undefined ? 1 : Number(pageValue)
  const limit = limitValue === undefined ? 20 : Number(limitValue)
  const errors: Record<string, string> = {}
  if (!Number.isInteger(page) || page < 1) errors.page = 'Page must be an integer of 1 or greater.'
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) errors.limit = 'Limit must be an integer from 1 to 100.'
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return undefined
  }
  return { page, limit }
}

function parseFilterDate(value: string, endOfDay: boolean): Date | undefined {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const parsed = new Date(dateOnly ? `${value}T00:00:00.000Z` : value)
  if (!Number.isFinite(parsed.getTime())) return undefined
  if (dateOnly && parsed.toISOString().slice(0, 10) !== value) return undefined
  if (dateOnly && endOfDay) parsed.setUTCHours(23, 59, 59, 999)
  return parsed
}

export const create: RequestHandler = async (request, response, next) => {
  const user = response.locals.authUser
  if (!user || (user.role !== 'CUSTOMER' && user.role !== 'DEALER')) {
    response.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Only customers and approved dealers may place orders.' })
    return
  }
  if (!isRecord(request.body)) {
    validationError(response, { body: 'A JSON object is required.' })
    return
  }
  const errors: Record<string, string> = {}
  const rawItems = request.body.items
  const items: OrderItemRequest[] = []
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 50) {
    errors.items = 'An order must contain between 1 and 50 product lines.'
  } else {
    rawItems.forEach((rawItem, index) => {
      if (!isRecord(rawItem)) {
        errors[`items.${index}`] = 'Each item must be an object.'
        return
      }
      const productId = typeof rawItem.productId === 'string' ? rawItem.productId.trim() : ''
      const quantity = rawItem.quantity
      if (!productId || productId.length > 100) errors[`items.${index}.productId`] = 'A valid product ID is required.'
      if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
        errors[`items.${index}.quantity`] = 'Quantity must be a positive whole number.'
      }
      if (productId && typeof quantity === 'number' && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY) {
        items.push({ productId, quantity })
      }
    })
    if (items.length === rawItems.length && new Set(items.map((item) => item.productId)).size !== items.length) {
      errors.items = 'Each product may appear only once in an order.'
    }
  }
  const requestedPaymentMethod = request.body.paymentMethod
  if (requestedPaymentMethod !== undefined && requestedPaymentMethod !== PaymentMethod.CASH_ON_DELIVERY) {
    errors.paymentMethod = 'Only CASH_ON_DELIVERY is supported.'
  }
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return
  }
  try {
    const order = await placeOrder(user.id, user.role, items)
    response.status(201).json({ success: true, message: 'Order placed.', data: { order } })
  } catch (error: unknown) {
    next(error)
  }
}

export const myOrders: RequestHandler = async (request, response, next) => {
  const pageArgs = pagination(request, response)
  if (!pageArgs) return
  try {
    const result = await listMyOrders(response.locals.authUser!.id, pageArgs.page, pageArgs.limit)
    response.json({
      success: true,
      data: result.orders,
      pagination: { ...pageArgs, total: result.total, totalPages: Math.ceil(result.total / pageArgs.limit) },
    })
  } catch (error: unknown) {
    next(error)
  }
}

export const allOrders: RequestHandler = async (request, response, next) => {
  const pageArgs = pagination(request, response)
  if (!pageArgs) return
  const errors: Record<string, string> = {}
  const search = queryText(request.query.search)?.trim()
  const statusValue = queryText(request.query.status)
  const userId = queryText(request.query.userId)?.trim()
  const fromValue = queryText(request.query.from)
  const toValue = queryText(request.query.to)
  const dateFrom = fromValue ? parseFilterDate(fromValue, false) : undefined
  const dateTo = toValue ? parseFilterDate(toValue, true) : undefined
  if (search && search.length > 100) errors.search = 'Search must be no more than 100 characters.'
  if (statusValue && !Object.values(OrderStatus).includes(statusValue as OrderStatus)) errors.status = 'Invalid order status.'
  if (userId && userId.length > 100) errors.userId = 'User ID is invalid.'
  if (fromValue && !dateFrom) errors.from = 'Enter a valid ISO date or timestamp.'
  if (toValue && !dateTo) errors.to = 'Enter a valid ISO date or timestamp.'
  if (dateFrom && dateTo && dateFrom > dateTo) errors.dateRange = 'The from date must not be after the to date.'
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return
  }
  try {
    const result = await listAllOrders({
      ...pageArgs,
      search: search || undefined,
      status: statusValue as OrderStatus | undefined,
      dateFrom,
      dateTo,
      userId: userId || undefined,
    })
    response.json({
      success: true,
      data: result.orders,
      pagination: { ...pageArgs, total: result.total, totalPages: Math.ceil(result.total / pageArgs.limit) },
    })
  } catch (error: unknown) {
    next(error)
  }
}

export const byId: RequestHandler = async (request, response, next) => {
  const user = response.locals.authUser!
  try {
    const order = await getOrder(routeId(request.params.orderId), user.id, user.role)
    response.json({ success: true, data: { order } })
  } catch (error: unknown) {
    next(error)
  }
}

export const updateStatus: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body) || !Object.values(OrderStatus).includes(request.body.status as OrderStatus)) {
    validationError(response, { status: `Status must be one of: ${Object.values(OrderStatus).join(', ')}.` })
    return
  }
  try {
    const order = await changeOrderStatus(routeId(request.params.orderId), request.body.status as OrderStatus, response.locals.authUser!.id)
    response.json({ success: true, message: 'Order status updated.', data: { order } })
  } catch (error: unknown) {
    next(error)
  }
}

export const updatePayment: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body) || request.body.status !== 'PAID') {
    validationError(response, { status: 'Payment status must be PAID when recording collected cash on delivery.' })
    return
  }
  const rawReference = request.body.transactionReference
  let transactionReference: string | undefined
  if (rawReference !== undefined) {
    if (typeof rawReference !== 'string' || rawReference.trim().length > 100) {
      validationError(response, { transactionReference: 'Transaction reference must be text of no more than 100 characters.' })
      return
    }
    transactionReference = rawReference.trim() || undefined
  }
  try {
    const order = await markCashOnDeliveryPaid(routeId(request.params.orderId), transactionReference)
    response.json({ success: true, message: 'Cash on delivery payment recorded.', data: { order } })
  } catch (error: unknown) {
    next(error)
  }
}

export const cancel: RequestHandler = async (request, response, next) => {
  const user = response.locals.authUser!
  try {
    const order = await cancelOrder(routeId(request.params.orderId), user.id, user.role === 'ADMIN')
    response.json({ success: true, message: 'Order cancelled and stock restored.', data: { order } })
  } catch (error: unknown) {
    next(error)
  }
}

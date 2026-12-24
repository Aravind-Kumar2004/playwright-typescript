import { InventoryAdjustmentType } from '@prisma/client'
import type { RequestHandler } from 'express'
import { changeStock, getInventoryByProduct, getInventoryHistory, getLowStock, listInventory } from '../services/inventory.service.js'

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

function sendValidationError(response: Parameters<RequestHandler>[1], errors: Record<string, string>): void {
  response.status(422).json({ success: false, code: 'VALIDATION_ERROR', message: 'Please correct the invalid inventory fields.', errors })
}

export const list: RequestHandler = async (request, response, next) => {
  const pageValue = queryText(request.query.page)
  const limitValue = queryText(request.query.limit)
  const page = pageValue === undefined ? 1 : Number(pageValue)
  const limit = limitValue === undefined ? 20 : Number(limitValue)
  const search = queryText(request.query.search)?.trim()
  const errors: Record<string, string> = {}
  if (!Number.isInteger(page) || page < 1) errors.page = 'Page must be an integer of 1 or greater.'
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.limit = 'Limit must be an integer from 1 to 100.'
  if (search && search.length > 100) errors.search = 'Search must be no more than 100 characters.'
  if (Object.keys(errors).length) {
    sendValidationError(response, errors)
    return
  }
  try {
    const result = await listInventory({ search: search || undefined, page, limit })
    response.json({
      success: true,
      data: result.inventory,
      pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
    })
  } catch (error: unknown) {
    next(error)
  }
}

export const byProduct: RequestHandler = async (request, response, next) => {
  try {
    const inventory = await getInventoryByProduct(routeId(request.params.productId))
    response.json({ success: true, data: { inventory } })
  } catch (error: unknown) {
    next(error)
  }
}

export const update: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    sendValidationError(response, { body: 'A JSON object is required.' })
    return
  }
  const { quantity, reason } = request.body
  const errors: Record<string, string> = {}
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    errors.quantity = 'Quantity must be a non-negative whole number in the supported range.'
  }
  if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 500)) {
    errors.reason = 'Reason must be between 3 and 500 characters.'
  }
  if (Object.keys(errors).length) {
    sendValidationError(response, errors)
    return
  }
  try {
    const result = await changeStock({
      productId: routeId(request.params.productId),
      adjustmentType: InventoryAdjustmentType.SET,
      quantity: quantity as number,
      reason: typeof reason === 'string' ? reason.trim() : 'Manual stock update',
      createdBy: response.locals.authUser!.id,
    })
    response.json({ success: true, message: 'Inventory updated.', data: result })
  } catch (error: unknown) {
    next(error)
  }
}

export const adjust: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    sendValidationError(response, { body: 'A JSON object is required.' })
    return
  }
  const { adjustmentType, quantity, reason } = request.body
  const errors: Record<string, string> = {}
  if (adjustmentType !== InventoryAdjustmentType.ADD && adjustmentType !== InventoryAdjustmentType.REMOVE) {
    errors.adjustmentType = 'Adjustment type must be ADD or REMOVE.'
  }
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    errors.quantity = 'Adjustment quantity must be a positive whole number in the supported range.'
  }
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 500) {
    errors.reason = 'Reason must be between 3 and 500 characters.'
  }
  if (Object.keys(errors).length) {
    sendValidationError(response, errors)
    return
  }
  try {
    const result = await changeStock({
      productId: routeId(request.params.productId),
      adjustmentType: adjustmentType as InventoryAdjustmentType,
      quantity: quantity as number,
      reason: (reason as string).trim(),
      createdBy: response.locals.authUser!.id,
    })
    response.json({ success: true, message: 'Inventory adjusted.', data: result })
  } catch (error: unknown) {
    next(error)
  }
}

export const lowStock: RequestHandler = async (request, response, next) => {
  const thresholdValue = queryText(request.query.threshold)
  const threshold = thresholdValue === undefined ? 10 : Number(thresholdValue)
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > MAX_QUANTITY) {
    sendValidationError(response, { threshold: 'Threshold must be a non-negative whole number in the supported range.' })
    return
  }
  try {
    const inventory = await getLowStock(threshold)
    response.json({ success: true, data: { threshold, inventory } })
  } catch (error: unknown) {
    next(error)
  }
}

export const history: RequestHandler = async (request, response, next) => {
  try {
    const transactions = await getInventoryHistory(routeId(request.params.productId))
    response.json({ success: true, data: { transactions } })
  } catch (error: unknown) {
    next(error)
  }
}

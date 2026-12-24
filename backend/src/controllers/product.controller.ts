import type { RequestHandler } from 'express'
import { createProduct, deactivateProduct, getProductById, listProducts, shapeProduct, updateProduct } from '../services/product.service.js'
import type { ProductInput } from '../services/product.service.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() : undefined
}

function validationError(response: Parameters<RequestHandler>[1], errors: Record<string, string>): void {
  response.status(422).json({ success: false, code: 'VALIDATION_ERROR', message: 'Please correct the invalid product fields.', errors })
}

function parseProductFields(body: Record<string, unknown>, partial: boolean): { values: Partial<ProductInput>; errors: Record<string, string> } {
  const values: Partial<ProductInput> = {}
  const errors: Record<string, string> = {}
  const requiredText = ['name', 'brand', 'modelNumber', 'categoryId'] as const
  const maxLengths = { name: 150, brand: 100, modelNumber: 80, categoryId: 100 } as const

  for (const field of requiredText) {
    const raw = body[field]
    if (partial && raw === undefined) continue
    const value = stringValue(raw)
    if (!value || value.length > maxLengths[field]) {
      errors[field] = `${field} is required and must be no more than ${maxLengths[field]} characters.`
    } else {
      values[field] = value
    }
  }

  if (body.description === undefined && !partial) values.description = null
  else if (body.description !== undefined) {
    if (body.description === null) values.description = null
    else if (typeof body.description === 'string' && body.description.trim().length <= 2000) {
      values.description = body.description.trim() || null
    } else errors.description = 'Description must be text of no more than 2000 characters or null.'
  }

  for (const field of ['voltage', 'capacityAh', 'retailPrice', 'wholesalePrice'] as const) {
    const raw = body[field]
    if (partial && raw === undefined) continue
    const number = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : Number.NaN
    if (!Number.isFinite(number)) {
      errors[field] = `${field} must be a valid number.`
      continue
    }
    if (field === 'voltage') {
      if (!Number.isInteger(number) || number < 6 || number > 48) errors.voltage = 'Voltage must be a whole number from 6 to 48.'
      else values.voltage = number
      continue
    }
    if (number <= 0) {
      errors[field] = `${field} must be greater than zero.`
      continue
    }
    if (number >= 10_000_000_000 || !/^\d+(\.\d{1,2})?$/.test(String(raw).trim())) {
      errors[field] = `${field} must fit the database decimal format with at most 2 decimal places.`
      continue
    }
    if (field === 'capacityAh') {
      if (number > 99999.99) errors.capacityAh = 'Capacity must not exceed 99999.99 Ah.'
      else values.capacityAh = String(number)
    } else {
      values[field] = number.toFixed(2)
    }
  }

  const retail = values.retailPrice === undefined ? undefined : Number(values.retailPrice)
  const wholesale = values.wholesalePrice === undefined ? undefined : Number(values.wholesalePrice)
  if (retail !== undefined && wholesale !== undefined && wholesale > retail) {
    errors.wholesalePrice = 'Wholesale price cannot be greater than retail price.'
  }
  return { values, errors }
}

function queryString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function routeId(value: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : value
}

export const list: RequestHandler = async (request, response, next) => {
  const pageText = queryString(request.query.page)
  const limitText = queryString(request.query.limit)
  const page = pageText === undefined ? 1 : Number(pageText)
  const limit = limitText === undefined ? 12 : Number(limitText)
  const search = queryString(request.query.search)?.trim()
  const categoryId = queryString(request.query.categoryId)?.trim()
  const errors: Record<string, string> = {}
  if (!Number.isInteger(page) || page < 1) errors.page = 'Page must be an integer greater than or equal to 1.'
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) errors.limit = 'Limit must be an integer from 1 to 100.'
  if (search && search.length > 100) errors.search = 'Search must be no more than 100 characters.'
  if (categoryId && categoryId.length > 100) errors.categoryId = 'Category ID is invalid.'
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return
  }
  try {
    const result = await listProducts({ page, limit, search: search || undefined, categoryId: categoryId || undefined })
    const role = response.locals.authUser?.role
    response.json({
      success: true,
      data: result.products.map((product) => shapeProduct(product, role)),
      pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) },
    })
  } catch (error: unknown) {
    next(error)
  }
}

export const byId: RequestHandler = async (request, response, next) => {
  try {
    const product = await getProductById(routeId(request.params.id))
    response.json({ success: true, data: { product: shapeProduct(product, response.locals.authUser?.role) } })
  } catch (error: unknown) {
    next(error)
  }
}

export const create: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    validationError(response, { body: 'A JSON object is required.' })
    return
  }
  const { values, errors } = parseProductFields(request.body, false)
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return
  }
  try {
    const product = await createProduct(values as ProductInput)
    response.status(201).json({ success: true, message: 'Product created.', data: { product: shapeProduct(product, 'ADMIN') } })
  } catch (error: unknown) {
    next(error)
  }
}

export const update: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    validationError(response, { body: 'A JSON object is required.' })
    return
  }
  const { values, errors } = parseProductFields(request.body, true)
  if (!Object.keys(values).length && !Object.keys(errors).length) errors.body = 'At least one product field must be provided.'
  if (Object.keys(errors).length) {
    validationError(response, errors)
    return
  }
  try {
    const product = await updateProduct(routeId(request.params.id), values)
    response.json({ success: true, message: 'Product updated.', data: { product: shapeProduct(product, 'ADMIN') } })
  } catch (error: unknown) {
    next(error)
  }
}

export const deactivate: RequestHandler = async (request, response, next) => {
  try {
    await deactivateProduct(routeId(request.params.id))
    response.json({ success: true, message: 'Product deactivated.' })
  } catch (error: unknown) {
    next(error)
  }
}

import type { RequestHandler } from 'express'
import { listAvailableCategories } from '../services/category.service.js'

export const listCategories: RequestHandler = async (_request, response, next) => {
  try {
    const categories = await listAvailableCategories()
    response.json({ success: true, data: { categories } })
  } catch (error: unknown) {
    next(error)
  }
}

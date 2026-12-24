import type { RequestHandler } from 'express'

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  const error = new Error(`Route not found: ${request.method} ${request.originalUrl}`)
  Object.assign(error, { statusCode: 404 })
  next(error)
}

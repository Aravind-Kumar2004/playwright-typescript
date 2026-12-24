import type { ErrorRequestHandler } from 'express'
import { config } from '../config/env.js'

type HttpError = Error & { status?: number; statusCode?: number; code?: string }

export const errorHandler: ErrorRequestHandler = (error: HttpError, _request, response, _next) => {
  const statusCandidate = error.statusCode ?? error.status
  const statusCode = typeof statusCandidate === 'number' && statusCandidate >= 400 && statusCandidate <= 599
    ? statusCandidate
    : 500
  const message = statusCode === 500 && config.nodeEnv === 'production'
    ? 'An unexpected server error occurred.'
    : error.message

  response.status(statusCode).json({
    success: false,
    message,
    ...(error.code && { code: error.code }),
  })
}

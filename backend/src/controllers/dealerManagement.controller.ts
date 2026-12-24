import type { RequestHandler } from 'express'
import { listDealers, updateDealerStatus, type DealerStatusAction } from '../services/dealerManagement.service.js'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const allowedStatuses = new Set<DealerStatusAction>(['APPROVED', 'REJECTED', 'SUSPENDED'])

export const getDealers: RequestHandler = async (_request, response, next) => {
  try {
    const dealers = await listDealers()
    response.json({ success: true, data: { dealers } })
  } catch (error: unknown) {
    next(error)
  }
}

export const changeDealerStatus: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body) || typeof request.body.status !== 'string' || !allowedStatuses.has(request.body.status as DealerStatusAction)) {
    response.status(422).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Status must be APPROVED, REJECTED, or SUSPENDED.',
      errors: { status: 'Choose a supported dealer status.' },
    })
    return
  }

  try {
    const routeId = Array.isArray(request.params.id) ? request.params.id[0] ?? '' : request.params.id
    const dealer = await updateDealerStatus(routeId, request.body.status as DealerStatusAction)
    response.json({ success: true, message: 'Dealer status updated.', data: { dealer } })
  } catch (error: unknown) {
    next(error)
  }
}

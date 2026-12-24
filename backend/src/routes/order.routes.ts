import type { RequestHandler } from 'express'
import { Router } from 'express'
import { allOrders, byId, cancel, create, myOrders, updatePayment, updateStatus } from '../controllers/order.controller.js'
import { adminOnly, approvedDealerOnly, authenticate } from '../middleware/auth.middleware.js'

const customerOrApprovedDealer: RequestHandler = (request, response, next) => {
  const role = response.locals.authUser?.role
  if (role === 'CUSTOMER') {
    next()
    return
  }
  if (role === 'DEALER') {
    approvedDealerOnly(request, response, next)
    return
  }
  response.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Only customers and approved dealers may place orders.' })
}

export const orderRouter = Router()

orderRouter.post('/', authenticate, customerOrApprovedDealer, create)
orderRouter.get('/my-orders', authenticate, myOrders)
orderRouter.get('/', authenticate, adminOnly, allOrders)
orderRouter.get('/:orderId', authenticate, byId)
orderRouter.patch('/:orderId/status', authenticate, adminOnly, updateStatus)
orderRouter.patch('/:orderId/payment', authenticate, adminOnly, updatePayment)
orderRouter.patch('/:orderId/cancel', authenticate, cancel)

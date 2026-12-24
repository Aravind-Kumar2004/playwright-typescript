import { Router } from 'express'
import { changeDealerStatus, getDealers } from '../controllers/dealerManagement.controller.js'
import { adminOnly, authenticate } from '../middleware/auth.middleware.js'

export const adminRouter = Router()

adminRouter.use(authenticate, adminOnly)
adminRouter.get('/dealers', getDealers)
adminRouter.patch('/dealers/:id/status', changeDealerStatus)

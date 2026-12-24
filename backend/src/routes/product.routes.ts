import { Router } from 'express'
import { byId, create, deactivate, list, update } from '../controllers/product.controller.js'
import { adminOnly, authenticate, optionalAuthenticate } from '../middleware/auth.middleware.js'

export const productRouter = Router()

productRouter.get('/', optionalAuthenticate, list)
productRouter.get('/:id', optionalAuthenticate, byId)
productRouter.post('/', authenticate, adminOnly, create)
productRouter.put('/:id', authenticate, adminOnly, update)
productRouter.delete('/:id', authenticate, adminOnly, deactivate)

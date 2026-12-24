import { Router } from 'express'
import { adjust, byProduct, history, list, lowStock, update } from '../controllers/inventory.controller.js'
import { adminOnly, authenticate } from '../middleware/auth.middleware.js'

export const inventoryRouter = Router()

inventoryRouter.use(authenticate, adminOnly)
inventoryRouter.get('/low-stock', lowStock)
inventoryRouter.get('/', list)
inventoryRouter.get('/:productId/history', history)
inventoryRouter.get('/:productId', byProduct)
inventoryRouter.put('/:productId', update)
inventoryRouter.patch('/:productId/adjust', adjust)

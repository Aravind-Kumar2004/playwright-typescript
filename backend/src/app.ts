import cors from 'cors'
import express from 'express'
import { config } from './config/env.js'
import { errorHandler } from './middleware/errorHandler.middleware.js'
import { notFoundHandler } from './middleware/notFound.middleware.js'
import { healthRouter } from './routes/health.routes.js'
import { authRouter } from './routes/auth.routes.js'
import { productRouter } from './routes/product.routes.js'
import { categoryRouter } from './routes/category.routes.js'
import { inventoryRouter } from './routes/inventory.routes.js'
import { orderRouter } from './routes/order.routes.js'
import { adminRouter } from './routes/admin.routes.js'
import { notificationRouter } from './routes/notification.routes.js'

export const app = express()

app.use(cors({ origin: config.frontendOrigin, credentials: true }))
app.use(express.json({ limit: '1mb' }))

app.use('/api', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/products', productRouter)
app.use('/api/categories', categoryRouter)
app.use('/api/inventory', inventoryRouter)
app.use('/api/orders', orderRouter)
app.use('/api/notifications', notificationRouter)
app.use('/api/admin', adminRouter)

app.use(notFoundHandler)
app.use(errorHandler)

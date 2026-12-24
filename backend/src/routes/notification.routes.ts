import { Router } from 'express'
import { getNotifications, markAllRead, markRead, postAdminNotification } from '../controllers/notification.controller.js'
import { adminOnly, authenticate } from '../middleware/auth.middleware.js'

export const notificationRouter = Router()
notificationRouter.use(authenticate)
notificationRouter.get('/', getNotifications)
notificationRouter.post('/', adminOnly, postAdminNotification)
notificationRouter.patch('/read-all', markAllRead)
notificationRouter.patch('/:notificationId/read', markRead)

import type { RequestHandler } from 'express'
import { createAdminNotification, listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notification.service.js'

const MAX_PAGE_SIZE = 100
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function routeId(value: string | string[]): string { return Array.isArray(value) ? value[0] ?? '' : value }
function invalid(response: Parameters<RequestHandler>[1], errors: Record<string, string>) {
  response.status(422).json({ success: false, code: 'VALIDATION_ERROR', message: 'Please correct the invalid notification fields.', errors })
}

export const getNotifications: RequestHandler = async (request, response, next) => {
  const page = request.query.page === undefined ? 1 : Number(request.query.page)
  const limit = request.query.limit === undefined ? 30 : Number(request.query.limit)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    invalid(response, { pagination: 'Page must be positive and limit must be from 1 to 100.' })
    return
  }
  try {
    const user = response.locals.authUser!
    const result = await listNotifications(user.id, user.role, page, limit)
    response.json({ success: true, data: result.notifications, unreadCount: result.unreadCount, pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) } })
  } catch (error: unknown) { next(error) }
}

export const postAdminNotification: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) { invalid(response, { body: 'A JSON object is required.' }); return }
  const { type, title, message, entityId } = request.body
  const errors: Record<string, string> = {}
  if (typeof type !== 'string' || !type.trim() || type.trim().length > 60) errors.type = 'Type is required and must be at most 60 characters.'
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) errors.title = 'Title is required and must be at most 120 characters.'
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 500) errors.message = 'Message is required and must be at most 500 characters.'
  if (entityId !== undefined && (typeof entityId !== 'string' || entityId.length > 100)) errors.entityId = 'Entity ID must be text of at most 100 characters.'
  if (Object.keys(errors).length) { invalid(response, errors); return }
  try {
    const notification = await createAdminNotification({ type: (type as string).trim(), title: (title as string).trim(), message: (message as string).trim(), ...(typeof entityId === 'string' && entityId.trim() && { entityId: entityId.trim() }) })
    response.status(201).json({ success: true, message: 'Admin notification created.', data: { notification } })
  } catch (error: unknown) { next(error) }
}

export const markRead: RequestHandler = async (request, response, next) => {
  try {
    const user = response.locals.authUser!
    const notification = await markNotificationRead(routeId(request.params.notificationId), user.id, user.role)
    response.json({ success: true, data: { notification } })
  } catch (error: unknown) { next(error) }
}

export const markAllRead: RequestHandler = async (_request, response, next) => {
  try {
    const user = response.locals.authUser!
    const updatedCount = await markAllNotificationsRead(user.id, user.role)
    response.json({ success: true, data: { updatedCount } })
  } catch (error: unknown) { next(error) }
}

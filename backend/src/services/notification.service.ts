import type { Prisma, UserRole } from '@prisma/client'
import { prisma } from '../config/database.js'
import { AppError } from '../utils/appError.js'

type NotificationWriter = Prisma.TransactionClient | typeof prisma

export interface NotificationInput {
  recipientRole: UserRole
  userId?: string
  type: string
  title: string
  message: string
  entityId?: string
}

export function createNotification(writer: NotificationWriter, input: NotificationInput) {
  return writer.notification.create({ data: input })
}

export async function listNotifications(userId: string, role: UserRole, page: number, limit: number) {
  const where: Prisma.NotificationWhereInput = role === 'ADMIN'
    ? { recipientRole: 'ADMIN', userId: null }
    : { recipientRole: role, userId }
  const [notifications, total, unreadCount] = await prisma.$transaction([
    prisma.notification.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
  ])
  return { notifications, total, unreadCount }
}

export async function markNotificationRead(notificationId: string, userId: string, role: UserRole) {
  const where: Prisma.NotificationWhereInput = role === 'ADMIN'
    ? { id: notificationId, recipientRole: 'ADMIN', userId: null }
    : { id: notificationId, recipientRole: role, userId }
  const notification = await prisma.notification.findFirst({ where })
  if (!notification) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.')
  if (notification.readAt) return notification
  const changed = await prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } })
  if (!changed.count) return prisma.notification.findUniqueOrThrow({ where: { id: notificationId } })
  return prisma.notification.findUniqueOrThrow({ where: { id: notificationId } })
}

export async function markAllNotificationsRead(userId: string, role: UserRole) {
  const where: Prisma.NotificationWhereInput = role === 'ADMIN'
    ? { recipientRole: 'ADMIN', userId: null, readAt: null }
    : { recipientRole: role, userId, readAt: null }
  const result = await prisma.notification.updateMany({ where, data: { readAt: new Date() } })
  return result.count
}

export async function createAdminNotification(input: Pick<NotificationInput, 'type' | 'title' | 'message' | 'entityId'>) {
  return createNotification(prisma, { ...input, recipientRole: 'ADMIN' })
}

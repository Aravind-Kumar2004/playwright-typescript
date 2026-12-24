import { apiClient } from './api'

export interface AppNotification {
  id: string
  type: string
  title: string
  message: string
  entityId: string | null
  readAt: string | null
  createdAt: string
}

interface Envelope<T> {
  success: boolean
  data: T
  unreadCount?: number
}

export async function fetchNotifications(limit = 30) {
  const { data } = await apiClient.get<Envelope<AppNotification[]>>('/notifications', { params: { limit } })
  return { notifications: data.data, unreadCount: data.unreadCount ?? 0 }
}

export async function markNotificationRead(id: string) {
  const { data } = await apiClient.patch<Envelope<{ notification: AppNotification }>>(`/notifications/${encodeURIComponent(id)}/read`)
  return data.data.notification
}

export async function markAllNotificationsRead() {
  const { data } = await apiClient.patch<Envelope<{ updatedCount: number }>>('/notifications/read-all')
  return data.data.updatedCount
}

import type { AccountStatus, Prisma } from '@prisma/client'
import { prisma } from '../config/database.js'
import { AppError } from '../utils/appError.js'
import { createNotification } from './notification.service.js'

const dealerSelect = {
  id: true,
  name: true,
  businessName: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect

export type DealerManagementStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
export type DealerStatusAction = Exclude<DealerManagementStatus, 'PENDING'>

export interface DealerRecord {
  id: string
  name: string
  businessName: string | null
  email: string
  phone: string | null
  status: DealerManagementStatus
  createdAt: Date
}

function mapStatus(status: AccountStatus): DealerManagementStatus {
  if (status === 'PENDING_APPROVAL') return 'PENDING'
  if (status === 'ACTIVE') return 'APPROVED'
  return status
}

function toDealerRecord(user: Prisma.UserGetPayload<{ select: typeof dealerSelect }>): DealerRecord {
  return { ...user, status: mapStatus(user.status) }
}

export async function listDealers(): Promise<DealerRecord[]> {
  const dealers = await prisma.user.findMany({
    where: { role: 'DEALER' },
    select: dealerSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  })
  return dealers.map(toDealerRecord)
}

function databaseStatus(status: DealerStatusAction): AccountStatus {
  if (status === 'APPROVED') return 'ACTIVE'
  return status
}

export async function updateDealerStatus(id: string, nextStatus: DealerStatusAction): Promise<DealerRecord> {
  const existing = await prisma.user.findFirst({
    where: { id, role: 'DEALER' },
    select: { id: true, status: true },
  })
  if (!existing) throw new AppError(404, 'DEALER_NOT_FOUND', 'Dealer account not found.')

  const allowed = nextStatus === 'APPROVED'
    ? existing.status !== 'ACTIVE'
    : nextStatus === 'REJECTED'
      ? existing.status === 'PENDING_APPROVAL'
      : existing.status === 'ACTIVE'
  if (!allowed) {
    throw new AppError(409, 'INVALID_DEALER_STATUS_TRANSITION', 'The dealer status has changed or this status transition is not allowed.')
  }

  return prisma.$transaction(async (transaction) => {
    const result = await transaction.user.updateMany({
      where: { id, role: 'DEALER', status: existing.status },
      data: { status: databaseStatus(nextStatus) },
    })
    if (result.count !== 1) {
      throw new AppError(409, 'INVALID_DEALER_STATUS_TRANSITION', 'The dealer status has changed. Refresh the list and try again.')
    }
    if (nextStatus === 'APPROVED' || nextStatus === 'REJECTED') {
      await createNotification(transaction, {
        recipientRole: 'DEALER', userId: id,
        type: nextStatus === 'APPROVED' ? 'DEALER_APPROVED' : 'DEALER_REJECTED',
        title: nextStatus === 'APPROVED' ? 'Dealer account approved' : 'Dealer application rejected',
        message: nextStatus === 'APPROVED' ? 'Your AutoVolt dealer account has been approved.' : 'Your AutoVolt dealer application was rejected.',
        entityId: id,
      })
    }
    const updated = await transaction.user.findUniqueOrThrow({ where: { id }, select: dealerSelect })
    return toDealerRecord(updated)
  })
}

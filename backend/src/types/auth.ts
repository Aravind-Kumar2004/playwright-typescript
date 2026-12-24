import type { Prisma } from '@prisma/client'

export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  businessName: true,
  businessAddress: true,
  gstin: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>

export interface RegistrationInput {
  name: string
  email: string
  phone: string
  password: string
  role: 'CUSTOMER' | 'DEALER'
  businessName?: string
  businessAddress?: string
  gstin?: string
}

export interface LoginInput {
  email: string
  password: string
}

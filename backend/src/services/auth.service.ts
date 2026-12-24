import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { Prisma, type UserRole } from '@prisma/client'
import { prisma } from '../config/database.js'
import { config } from '../config/env.js'
import { publicUserSelect } from '../types/auth.js'
import type { LoginInput, PublicUser, RegistrationInput } from '../types/auth.js'
import { AppError } from '../utils/appError.js'
import { createNotification } from './notification.service.js'

const BCRYPT_ROUNDS = 12

export async function registerUser(input: RegistrationInput): Promise<PublicUser> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
  try {
    return await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone,
          password: passwordHash,
          role: input.role as UserRole,
          status: input.role === 'DEALER' ? 'PENDING_APPROVAL' : 'ACTIVE',
          businessName: input.role === 'DEALER' ? input.businessName : null,
          businessAddress: input.role === 'DEALER' ? input.businessAddress : null,
          gstin: input.role === 'DEALER' ? input.gstin ?? null : null,
        },
        select: publicUserSelect,
      })
      await createNotification(transaction, {
        recipientRole: 'ADMIN', type: input.role === 'DEALER' ? 'NEW_DEALER_REGISTRATION' : 'NEW_CUSTOMER_REGISTRATION',
        title: input.role === 'DEALER' ? 'New dealer registration' : 'New customer registration',
        message: `${user.name} registered as a ${input.role.toLowerCase()}.`, entityId: user.id,
      })
      return user
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'EMAIL_OR_PHONE_ALREADY_EXISTS', 'An account with this email or phone number already exists.')
    }
    throw error
  }
}

export async function loginUser(input: LoginInput): Promise<{ user: PublicUser; accessToken: string }> {
  const account = await prisma.user.findUnique({ where: { email: input.email } })
  if (!account || !(await bcrypt.compare(input.password, account.password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }
  if (account.status === 'SUSPENDED') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.')
  }
  if (account.status === 'REJECTED') {
    throw new AppError(403, 'ACCOUNT_REJECTED', 'This account is not approved for access.')
  }
  if (account.role === 'DEALER' && account.status === 'PENDING_APPROVAL') {
    throw new AppError(403, 'DEALER_PENDING_APPROVAL', 'Your dealer account is pending admin approval.')
  }
  if (account.status !== 'ACTIVE') {
    throw new AppError(403, 'ACCOUNT_UNAVAILABLE', 'This account is not permitted to access the API.')
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: account.id },
    select: publicUserSelect,
  })
  const accessToken = jwt.sign({}, config.jwtSecret as string, {
    subject: user.id,
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  })
  return { user, accessToken }
}

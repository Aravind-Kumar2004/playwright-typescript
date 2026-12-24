import jwt from 'jsonwebtoken'
import type { RequestHandler } from 'express'
import { prisma } from '../config/database.js'
import { config } from '../config/env.js'
import { publicUserSelect } from '../types/auth.js'
import type { PublicUser } from '../types/auth.js'

declare global {
  namespace Express {
    interface Locals {
      authUser?: PublicUser
    }
  }
}

export const authenticate: RequestHandler = async (request, response, next) => {
  const authorization = request.header('authorization')
  const bearerToken = authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : ''
  const cookieToken = request.headers.cookie?.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith('autovolt_access='))?.slice('autovolt_access='.length)
  const token = bearerToken || cookieToken || ''
  if (!token) {
    response.status(401).json({ success: false, code: 'AUTHENTICATION_REQUIRED', message: 'A valid session or bearer token is required.' })
    return
  }

  let subject: string
  try {
    const payload = jwt.verify(token, config.jwtSecret as string)
    if (typeof payload === 'string' || typeof payload.sub !== 'string') throw new Error('Invalid token subject.')
    subject = payload.sub
  } catch {
    response.status(401).json({ success: false, code: 'INVALID_TOKEN', message: 'The access token is invalid or expired.' })
    return
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: subject }, select: publicUserSelect })
    if (!user) {
      response.status(401).json({ success: false, code: 'INVALID_TOKEN', message: 'The access token is invalid or expired.' })
      return
    }
    if (user.status === 'SUSPENDED' || user.status === 'REJECTED') {
      response.status(403).json({ success: false, code: 'ACCOUNT_UNAVAILABLE', message: 'This account is not permitted to access the API.' })
      return
    }
    if (user.role === 'DEALER' && user.status === 'PENDING_APPROVAL') {
      response.status(403).json({ success: false, code: 'DEALER_PENDING_APPROVAL', message: 'Your dealer account is pending admin approval.' })
      return
    }
    if (user.status !== 'ACTIVE') {
      response.status(403).json({ success: false, code: 'ACCOUNT_UNAVAILABLE', message: 'This account is not permitted to access the API.' })
      return
    }
    response.locals.authUser = user
    next()
  } catch (error: unknown) {
    next(error)
  }
}

export const optionalAuthenticate: RequestHandler = (request, response, next) => {
  const hasBearerToken = Boolean(request.header('authorization'))
  const hasSessionCookie = request.headers.cookie?.split(';').some((cookie) => cookie.trim().startsWith('autovolt_access=')) ?? false
  if (!hasBearerToken && !hasSessionCookie) {
    next()
    return
  }
  void authenticate(request, response, next)
}

function requireRole(role: PublicUser['role']): RequestHandler {
  return (_request, response, next) => {
    if (!response.locals.authUser || response.locals.authUser.role !== role) {
      response.status(403).json({ success: false, code: 'FORBIDDEN', message: 'You do not have permission to access this resource.' })
      return
    }
    next()
  }
}

export const adminOnly = requireRole('ADMIN')
export const customerOnly = requireRole('CUSTOMER')
export const approvedDealerOnly: RequestHandler = (_request, response, next) => {
  const user = response.locals.authUser
  if (!user || user.role !== 'DEALER') {
    response.status(403).json({ success: false, code: 'FORBIDDEN', message: 'Approved dealer access is required.' })
    return
  }
  if (user.status !== 'ACTIVE') {
    response.status(403).json({ success: false, code: 'DEALER_NOT_APPROVED', message: 'Your dealer account is not approved.' })
    return
  }
  next()
}

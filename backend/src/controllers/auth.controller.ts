import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { loginUser, registerUser } from '../services/auth.service.js'
import type { LoginInput, RegistrationInput } from '../types/auth.js'
import { AppError } from '../utils/appError.js'
import { config } from '../config/env.js'

const AUTH_COOKIE = 'autovolt_access'

function authCookieOptions() {
  return {
    httpOnly: true,
    secure: config.nodeEnv === 'production',
    sameSite: 'lax' as const,
    path: '/api',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() : undefined
}

function validationFailure(response: Parameters<RequestHandler>[1], errors: Record<string, string>): void {
  response.status(422).json({ success: false, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', errors })
}

export const register: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    validationFailure(response, { body: 'A JSON object is required.' })
    return
  }
  const body = request.body
  const name = text(body.name)
  const email = text(body.email)?.toLowerCase()
  const phone = text(body.phone)
  const password = typeof body.password === 'string' ? body.password : undefined
  const role = body.role
  const errors: Record<string, string> = {}
  if (!name || name.length < 2 || name.length > 100) errors.name = 'Name must be between 2 and 100 characters.'
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.'
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter a valid 10-digit Indian mobile number.'
  if (!password || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) errors.password = 'Password must be at least 8 characters and no more than 72 bytes.'
  if (role !== 'CUSTOMER' && role !== 'DEALER') errors.role = 'Role must be CUSTOMER or DEALER.'

  const businessName = text(body.businessName)
  const businessAddress = text(body.businessAddress)
  const gstin = text(body.gstin)?.toUpperCase()
  if (role === 'DEALER') {
    if (!businessName || businessName.length < 2 || businessName.length > 150) errors.businessName = 'Business name must be between 2 and 150 characters.'
    if (!businessAddress || businessAddress.length < 5 || businessAddress.length > 300) errors.businessAddress = 'Business address must be between 5 and 300 characters.'
    if (gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) errors.gstin = 'Enter a valid 15-character GSTIN.'
  }
  if (Object.keys(errors).length) {
    validationFailure(response, errors)
    return
  }

  const input: RegistrationInput = {
    name: name as string,
    email: email as string,
    phone: phone as string,
    password: password as string,
    role: role as RegistrationInput['role'],
    ...(role === 'DEALER' && { businessName, businessAddress, gstin }),
  }
  try {
    const user = await registerUser(input)
    response.status(201).json({ success: true, message: 'Account created successfully.', data: { user } })
  } catch (error: unknown) {
    next(error)
  }
}

export const login: RequestHandler = async (request, response, next) => {
  if (!isRecord(request.body)) {
    validationFailure(response, { body: 'A JSON object is required.' })
    return
  }
  const email = text(request.body.email)?.toLowerCase()
  const password = typeof request.body.password === 'string' ? request.body.password : undefined
  const errors: Record<string, string> = {}
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.'
  if (!password || password.length === 0) errors.password = 'Password is required.'
  if (Object.keys(errors).length) {
    validationFailure(response, errors)
    return
  }
  try {
    const result = await loginUser({ email: email as string, password: password as string } satisfies LoginInput)
    const tokenPayload = jwt.decode(result.accessToken)
    const maxAge = typeof tokenPayload === 'object' && tokenPayload !== null && tokenPayload.exp
      ? Math.max(0, tokenPayload.exp * 1000 - Date.now())
      : undefined
    response.cookie(AUTH_COOKIE, result.accessToken, { ...authCookieOptions(), ...(maxAge ? { maxAge } : {}) })
    response.json({ success: true, message: 'Login successful.', data: result })
  } catch (error: unknown) {
    next(error)
  }
}

export const logout: RequestHandler = (_request, response) => {
  response.clearCookie(AUTH_COOKIE, authCookieOptions())
  response.json({ success: true, message: 'Logged out successfully.' })
}

export const currentUser: RequestHandler = (_request, response, next) => {
  const user = response.locals.authUser
  if (!user) {
    next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'A valid bearer token is required.'))
    return
  }
  response.json({ success: true, data: { user } })
}

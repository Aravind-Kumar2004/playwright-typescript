import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { adminOnly, approvedDealerOnly, authenticate, customerOnly } from '../dist/middleware/auth.middleware.js'
import { errorHandler } from '../dist/middleware/errorHandler.middleware.js'

const prisma = new PrismaClient()

async function requestJson(url, method = 'GET', body, token, cookie) {
  const response = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json(), headers: response.headers }
}

const serverApp = express()
serverApp.use(express.json())
serverApp.use('/api/auth', authRouter)
serverApp.get('/__test/admin', authenticate, adminOnly, (_req, res) => res.json({ success: true }))
serverApp.get('/__test/dealer', authenticate, approvedDealerOnly, (_req, res) => res.json({ success: true }))
serverApp.get('/__test/customer', authenticate, customerOnly, (_req, res) => res.json({ success: true }))
serverApp.use(errorHandler)

const run = async () => {
  assert.ok(process.env.JWT_SECRET?.length >= 32, 'JWT_SECRET must be configured for auth integration tests')
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before auth tests')
  await prisma.$connect()
  const server = serverApp.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const customerEmail = `customer-${marker}@autovolt.test`
  const dealerEmail = `dealer-${marker}@autovolt.test`
  const customerPhone = `9${String(Date.now()).slice(-9)}`
  const dealerPhone = `8${String(Date.now() + 1).slice(-9)}`
  let customerId
  let dealerId

  try {
    const customerReg = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Test Customer', email: customerEmail, phone: customerPhone, password: 'CustomerPass123!', role: 'CUSTOMER',
    })
    assert.equal(customerReg.status, 201)
    assert.equal(customerReg.body.data.user.role, 'CUSTOMER')
    assert.equal(customerReg.body.data.user.status, 'ACTIVE')
    assert.equal('password' in customerReg.body.data.user, false)
    customerId = customerReg.body.data.user.id
    const storedCustomer = await prisma.user.findUniqueOrThrow({ where: { id: customerId } })
    assert.notEqual(storedCustomer.password, 'CustomerPass123!')
    assert.match(storedCustomer.password, /^\$2[aby]\$/)

    const dealerReg = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Test Dealer', email: dealerEmail, phone: dealerPhone, password: 'DealerPass123!', role: 'DEALER',
      businessName: 'Test Batteries', businessAddress: '12 Test Street, Pondicherry',
    })
    assert.equal(dealerReg.status, 201)
    assert.equal(dealerReg.body.data.user.status, 'PENDING_APPROVAL')
    assert.equal(dealerReg.body.data.user.businessName, 'Test Batteries')
    dealerId = dealerReg.body.data.user.id

    const duplicate = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Duplicate', email: customerEmail, phone: `7${String(Date.now()).slice(-9)}`, password: 'CustomerPass123!', role: 'CUSTOMER',
    })
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.body.code, 'EMAIL_OR_PHONE_ALREADY_EXISTS')
    const adminPublicReg = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Illegal Admin', email: `illegal-${marker}@autovolt.test`, phone: `6${String(Date.now()).slice(-9)}`, password: 'AdminPass123!', role: 'ADMIN',
    })
    assert.equal(adminPublicReg.status, 422)

    const invalidCredentials = await requestJson(`${base}/api/auth/login`, 'POST', { email: customerEmail, password: 'incorrect' })
    assert.equal(invalidCredentials.status, 401)
    assert.equal(invalidCredentials.body.code, 'INVALID_CREDENTIALS')
    const customerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: customerEmail, password: 'CustomerPass123!' })
    assert.equal(customerLogin.status, 200)
    assert.ok(customerLogin.body.data.accessToken)
    assert.equal('password' in customerLogin.body.data.user, false)
    const authCookie = customerLogin.headers.get('set-cookie')
    assert.match(authCookie ?? '', /autovolt_access=.*HttpOnly/i)
    assert.match(authCookie ?? '', /SameSite=Lax/i)
    const invalidJwt = await requestJson(`${base}/api/auth/me`, 'GET', undefined, 'not.a.jwt')
    assert.equal(invalidJwt.status, 401)
    const customerMe = await requestJson(`${base}/api/auth/me`, 'GET', undefined, customerLogin.body.data.accessToken)
    assert.equal(customerMe.status, 200)
    assert.equal(customerMe.body.data.user.id, customerId)
    const customerMeByCookie = await requestJson(`${base}/api/auth/me`, 'GET', undefined, undefined, authCookie?.split(';')[0])
    assert.equal(customerMeByCookie.status, 200)
    assert.equal(customerMeByCookie.body.data.user.id, customerId)
    const logout = await requestJson(`${base}/api/auth/logout`, 'POST', {})
    assert.equal(logout.status, 200)
    assert.match(logout.headers.get('set-cookie') ?? '', /autovolt_access=;/i)

    const pendingLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: dealerEmail, password: 'DealerPass123!' })
    assert.equal(pendingLogin.status, 403)
    assert.equal(pendingLogin.body.code, 'DEALER_PENDING_APPROVAL')
    const pendingToken = jwt.sign({}, process.env.JWT_SECRET, { subject: dealerId, expiresIn: '1h' })
    const pendingDealerAccess = await requestJson(`${base}/__test/dealer`, 'GET', undefined, pendingToken)
    assert.equal(pendingDealerAccess.status, 403)
    assert.equal(pendingDealerAccess.body.code, 'DEALER_PENDING_APPROVAL')

    const customerDeniedAdmin = await requestJson(`${base}/__test/admin`, 'GET', undefined, customerLogin.body.data.accessToken)
    assert.equal(customerDeniedAdmin.status, 403)
    const customerRoute = await requestJson(`${base}/__test/customer`, 'GET', undefined, customerLogin.body.data.accessToken)
    assert.equal(customerRoute.status, 200)

    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    })
    assert.equal(adminLogin.status, 200)
    const adminAccess = await requestJson(`${base}/__test/admin`, 'GET', undefined, adminLogin.body.data.accessToken)
    assert.equal(adminAccess.status, 200)

    await prisma.user.update({ where: { id: dealerId }, data: { status: 'ACTIVE' } })
    const approvedToken = jwt.sign({}, process.env.JWT_SECRET, { subject: dealerId, expiresIn: '1h' })
    const approvedDealerAccess = await requestJson(`${base}/__test/dealer`, 'GET', undefined, approvedToken)
    assert.equal(approvedDealerAccess.status, 200)
    const dealerDeniedCustomer = await requestJson(`${base}/__test/customer`, 'GET', undefined, approvedToken)
    assert.equal(dealerDeniedCustomer.status, 403)

    await prisma.user.update({ where: { id: dealerId }, data: { status: 'SUSPENDED' } })
    const suspendedLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: dealerEmail, password: 'DealerPass123!' })
    assert.equal(suspendedLogin.status, 403)
    assert.equal(suspendedLogin.body.code, 'ACCOUNT_SUSPENDED')
    const suspendedTokenAccess = await requestJson(`${base}/api/auth/me`, 'GET', undefined, approvedToken)
    assert.equal(suspendedTokenAccess.status, 403)
  } finally {
    const testUsers = await prisma.user.findMany({ where: { email: { in: [customerEmail, dealerEmail, `illegal-${marker}@autovolt.test`] } }, select: { id: true } })
    if (testUsers.length) await prisma.notification.deleteMany({ where: { entityId: { in: testUsers.map((user) => user.id) } } })
    await prisma.user.deleteMany({ where: { email: { in: [customerEmail, dealerEmail, `illegal-${marker}@autovolt.test`] } } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

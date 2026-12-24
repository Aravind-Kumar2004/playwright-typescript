import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { adminRouter } from '../dist/routes/admin.routes.js'
import { productRouter } from '../dist/routes/product.routes.js'
import { errorHandler } from '../dist/middleware/errorHandler.middleware.js'
import { notFoundHandler } from '../dist/middleware/notFound.middleware.js'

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

const testApp = express()
testApp.use(express.json())
testApp.use('/api/auth', authRouter)
testApp.use('/api/admin', adminRouter)
testApp.use('/api/products', productRouter)
testApp.use(notFoundHandler)
testApp.use(errorHandler)

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before dealer management tests')
  await prisma.$connect()
  const server = testApp.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const pendingEmail = `dealer-pending-${marker}@autovolt.test`
  const rejectedEmail = `dealer-rejected-${marker}@autovolt.test`
  const customerEmail = `dealer-test-customer-${marker}@autovolt.test`
  const phoneBase = String(Date.now()).slice(-9)
  const createdUserIds = []

  try {
    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    })
    assert.equal(adminLogin.status, 200)
    const adminToken = adminLogin.body.data.accessToken

    const customerRegistration = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Dealer Test Customer', email: customerEmail, phone: `6${phoneBase}`, password: 'CustomerPass123!', role: 'CUSTOMER',
    })
    assert.equal(customerRegistration.status, 201)
    createdUserIds.push(customerRegistration.body.data.user.id)
    const customerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: customerEmail, password: 'CustomerPass123!' })
    assert.equal(customerLogin.status, 200)
    const unauthorizedList = await requestJson(`${base}/api/admin/dealers`, 'GET', undefined, customerLogin.body.data.accessToken)
    assert.equal(unauthorizedList.status, 403)

    const registerDealer = async (name, email, phone) => {
      const result = await requestJson(`${base}/api/auth/register`, 'POST', {
        name, email, phone, password: 'DealerPass123!', role: 'DEALER',
        businessName: `${name} Business`, businessAddress: '20 Test Road, Pondicherry',
      })
      assert.equal(result.status, 201)
      createdUserIds.push(result.body.data.user.id)
      assert.equal(result.body.data.user.status, 'PENDING_APPROVAL')
      return result.body.data.user.id
    }

    const pendingId = await registerDealer('Pending Test Dealer', pendingEmail, `7${phoneBase}`)
    const rejectedId = await registerDealer('Rejected Test Dealer', rejectedEmail, `8${phoneBase}`)

    const listing = await requestJson(`${base}/api/admin/dealers`, 'GET', undefined, adminToken)
    assert.equal(listing.status, 200)
    const listedDealers = listing.body.data.dealers
    const pending = listedDealers.find((dealer) => dealer.id === pendingId)
    const rejected = listedDealers.find((dealer) => dealer.id === rejectedId)
    assert.ok(pending, 'A pending dealer is included in the admin list')
    assert.ok(rejected, 'The second pending dealer is included in the admin list')
    assert.equal(pending.status, 'PENDING')
    assert.equal(pending.email, pendingEmail)
    assert.equal(pending.businessName, 'Pending Test Dealer Business')
    assert.equal(pending.phone, `7${phoneBase}`)
    assert.ok(pending.createdAt)

    const approvedResult = await requestJson(`${base}/api/admin/dealers/${pendingId}/status`, 'PATCH', { status: 'APPROVED' }, adminToken)
    assert.equal(approvedResult.status, 200)
    assert.equal(approvedResult.body.data.dealer.status, 'APPROVED')
    const approvedStoredUser = await prisma.user.findUniqueOrThrow({ where: { id: pendingId }, select: { status: true } })
    assert.equal(approvedStoredUser.status, 'ACTIVE')

    const approvedLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: pendingEmail, password: 'DealerPass123!' })
    assert.equal(approvedLogin.status, 200)
    const dealerCookie = approvedLogin.headers.get('set-cookie')?.split(';')[0]
    const products = await requestJson(`${base}/api/products?limit=100`, 'GET', undefined, undefined, dealerCookie)
    assert.equal(products.status, 200)
    if (products.body.data.length > 0) {
      assert.equal('wholesalePrice' in products.body.data[0], true)
      assert.equal('retailPrice' in products.body.data[0], false)
    }

    const rejectedResult = await requestJson(`${base}/api/admin/dealers/${rejectedId}/status`, 'PATCH', { status: 'REJECTED' }, adminToken)
    assert.equal(rejectedResult.status, 200)
    assert.equal(rejectedResult.body.data.dealer.status, 'REJECTED')
    assert.ok(await prisma.notification.findFirst({ where: { recipientRole: 'DEALER', userId: rejectedId, type: 'DEALER_REJECTED' } }))
    const rejectedStoredUser = await prisma.user.findUniqueOrThrow({ where: { id: rejectedId }, select: { status: true } })
    assert.equal(rejectedStoredUser.status, 'REJECTED')
    const rejectedLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: rejectedEmail, password: 'DealerPass123!' })
    assert.equal(rejectedLogin.status, 403)
    assert.equal(rejectedLogin.body.code, 'ACCOUNT_REJECTED')

    const invalidTransition = await requestJson(`${base}/api/admin/dealers/${rejectedId}/status`, 'PATCH', { status: 'REJECTED' }, adminToken)
    assert.equal(invalidTransition.status, 409)
  } finally {
    await prisma.notification.deleteMany({ where: { entityId: { in: createdUserIds } } })
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

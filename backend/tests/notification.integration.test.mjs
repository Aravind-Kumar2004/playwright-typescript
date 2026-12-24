import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { adminRouter } from '../dist/routes/admin.routes.js'
import { notificationRouter } from '../dist/routes/notification.routes.js'
import { errorHandler } from '../dist/middleware/errorHandler.middleware.js'
import { notFoundHandler } from '../dist/middleware/notFound.middleware.js'

const prisma = new PrismaClient()
const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/admin', adminRouter)
app.use('/api/notifications', notificationRouter)
app.use(notFoundHandler)
app.use(errorHandler)

async function requestJson(url, method = 'GET', body, token) {
  const response = await fetch(url, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json() }
}

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before notification integration tests')
  await prisma.$connect()
  const server = app.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
  assert.equal(adminLogin.status, 200)
  const adminToken = adminLogin.body.data.accessToken
  const customerEmail = `notify-customer-${marker}@autovolt.test`
  const dealerEmail = `notify-dealer-${marker}@autovolt.test`
  const digits = marker.replaceAll('-', '').replace(/\D/g, '').slice(0, 9)
  const userIds = []
  let adminNotificationId
  try {
    const customer = await requestJson(`${base}/api/auth/register`, 'POST', { name: 'Notify Customer', email: customerEmail, phone: `6${digits}`, password: 'NotifyTestPass123!', role: 'CUSTOMER' })
    assert.equal(customer.status, 201)
    const dealer = await requestJson(`${base}/api/auth/register`, 'POST', { name: 'Notify Dealer', email: dealerEmail, phone: `7${digits}`, password: 'NotifyTestPass123!', role: 'DEALER', businessName: 'Notify Shop', businessAddress: '15 Notification Road, Pondicherry' })
    assert.equal(dealer.status, 201)
    userIds.push(customer.body.data.user.id, dealer.body.data.user.id)

    const adminFeed = await requestJson(`${base}/api/notifications`, 'GET', undefined, adminToken)
    assert.equal(adminFeed.status, 200)
    const registrationNotices = adminFeed.body.data.filter((notice) => [customer.body.data.user.id, dealer.body.data.user.id].includes(notice.entityId))
    assert.deepEqual(registrationNotices.map((notice) => notice.type).sort(), ['NEW_CUSTOMER_REGISTRATION', 'NEW_DEALER_REGISTRATION'])
    assert.ok(adminFeed.body.unreadCount >= 2)

    const customerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: customerEmail, password: 'NotifyTestPass123!' })
    assert.equal(customerLogin.status, 200)
    const customerToken = customerLogin.body.data.accessToken
    const customerFeed = await requestJson(`${base}/api/notifications`, 'GET', undefined, customerToken)
    assert.equal(customerFeed.status, 200)
    assert.equal(customerFeed.body.data.length, 0)

    const customerCantCreate = await requestJson(`${base}/api/notifications`, 'POST', { type: 'TEST', title: 'Test', message: 'Test' }, customerToken)
    assert.equal(customerCantCreate.status, 403)
    const adminCreated = await requestJson(`${base}/api/notifications`, 'POST', { type: 'ADMIN_TEST', title: 'Admin notice', message: 'Admin-only notice', entityId: marker }, adminToken)
    assert.equal(adminCreated.status, 201)
    adminNotificationId = adminCreated.body.data.notification.id

    const adminReadByCustomer = await requestJson(`${base}/api/notifications/${adminNotificationId}/read`, 'PATCH', {}, customerToken)
    assert.equal(adminReadByCustomer.status, 404)
    const individualRead = await requestJson(`${base}/api/notifications/${adminNotificationId}/read`, 'PATCH', {}, adminToken)
    assert.equal(individualRead.status, 200)
    assert.ok(individualRead.body.data.notification.readAt)
    const secondAdminCreated = await requestJson(`${base}/api/notifications`, 'POST', { type: 'ADMIN_TEST', title: 'Second admin notice', message: 'This notice is for the bulk-read check.' }, adminToken)
    assert.equal(secondAdminCreated.status, 201)
    const markedAll = await requestJson(`${base}/api/notifications/read-all`, 'PATCH', {}, customerToken)
    assert.equal(markedAll.status, 200)
    assert.equal(markedAll.body.data.updatedCount, 0)
    const adminMarkedAll = await requestJson(`${base}/api/notifications/read-all`, 'PATCH', {}, adminToken)
    assert.equal(adminMarkedAll.status, 200)
    assert.ok(adminMarkedAll.body.data.updatedCount >= 1)

    const approved = await requestJson(`${base}/api/admin/dealers/${dealer.body.data.user.id}/status`, 'PATCH', { status: 'APPROVED' }, adminToken)
    assert.equal(approved.status, 200)
    const dealerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: dealerEmail, password: 'NotifyTestPass123!' })
    assert.equal(dealerLogin.status, 200)
    const dealerFeed = await requestJson(`${base}/api/notifications`, 'GET', undefined, dealerLogin.body.data.accessToken)
    assert.equal(dealerFeed.status, 200)
    assert.ok(dealerFeed.body.data.some((notice) => notice.type === 'DEALER_APPROVED'))
  } finally {
    await prisma.notification.deleteMany({ where: { OR: [{ id: adminNotificationId ?? '' }, { entityId: { in: userIds } }, { type: 'ADMIN_TEST', title: { in: ['Admin notice', 'Second admin notice'] } }] } })
    if (userIds.length) await prisma.notification.deleteMany({ where: { entityId: { in: userIds } } })
    if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1 })

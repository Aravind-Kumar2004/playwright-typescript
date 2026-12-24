import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { orderRouter } from '../dist/routes/order.routes.js'
import { errorHandler } from '../dist/middleware/errorHandler.middleware.js'
import { notFoundHandler } from '../dist/middleware/notFound.middleware.js'

const prisma = new PrismaClient()
const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/orders', orderRouter)
app.use(notFoundHandler)
app.use(errorHandler)

async function requestJson(url, method = 'GET', body, token) {
  const response = await fetch(url, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json() }
}

async function register(base, name, email, phone, role) {
  return requestJson(`${base}/api/auth/register`, 'POST', {
    name,
    email,
    phone,
    password: 'PaymentTestPass123!',
    role,
    ...(role === 'DEALER' && { businessName: `${name} Shop`, businessAddress: '12 Payment Test Road, Pondicherry' }),
  })
}

async function login(base, email) {
  return requestJson(`${base}/api/auth/login`, 'POST', { email, password: 'PaymentTestPass123!' })
}

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before payment integration tests')
  await prisma.$connect()
  const server = app.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const customerEmail = `payment-customer-${marker}@autovolt.test`
  const otherEmail = `payment-other-${marker}@autovolt.test`
  const dealerEmail = `payment-dealer-${marker}@autovolt.test`
  const digits = marker.replaceAll('-', '').replace(/\D/g, '').slice(0, 9)
  const userIds = []
  const orderIds = []
  const productIds = []
  let categoryId

  try {
    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
    assert.equal(adminLogin.status, 200)
    const adminToken = adminLogin.body.data.accessToken

    const registrations = await Promise.all([
      register(base, 'Payment Customer', customerEmail, `6${digits}`, 'CUSTOMER'),
      register(base, 'Payment Other Customer', otherEmail, `7${digits}`, 'CUSTOMER'),
      register(base, 'Payment Dealer', dealerEmail, `8${digits}`, 'DEALER'),
    ])
    for (const result of registrations) assert.equal(result.status, 201)
    const [customerId, otherId, dealerId] = registrations.map((result) => result.body.data.user.id)
    userIds.push(customerId, otherId, dealerId)
    await prisma.user.update({ where: { id: dealerId }, data: { status: 'ACTIVE' } })

    const [customerLogin, otherLogin, dealerLogin] = await Promise.all([
      login(base, customerEmail), login(base, otherEmail), login(base, dealerEmail),
    ])
    assert.equal(customerLogin.status, 200)
    assert.equal(otherLogin.status, 200)
    assert.equal(dealerLogin.status, 200)
    const customerToken = customerLogin.body.data.accessToken
    const otherToken = otherLogin.body.data.accessToken
    const dealerToken = dealerLogin.body.data.accessToken

    const category = await prisma.category.create({ data: { name: `Payment API ${marker}` } })
    categoryId = category.id
    const product = await prisma.product.create({
      data: {
        name: 'Payment Test Battery', brand: 'PaymentVolt', modelNumber: `PAY-${marker.slice(0, 8)}`,
        voltage: 12, capacityAh: '60.00', retailPrice: '500.00', wholesalePrice: '400.00', categoryId,
        inventory: { create: { quantity: 10 } },
      },
    })
    productIds.push(product.id)

    const codResponse = await requestJson(`${base}/api/orders`, 'POST', { items: [{ productId: product.id, quantity: 1 }] }, customerToken)
    assert.equal(codResponse.status, 201)
    const codOrder = codResponse.body.data.order
    orderIds.push(codOrder.id)
    assert.equal(codOrder.paymentMethod, 'CASH_ON_DELIVERY')
    assert.equal(codOrder.paymentStatus, 'PENDING')
    assert.equal(codOrder.transactionReference, null)
    assert.equal(codOrder.paymentDate, null)

    const missingAuth = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID' })
    assert.equal(missingAuth.status, 401)
    const customerDenied = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID' }, customerToken)
    assert.equal(customerDenied.status, 403)
    const dealerDenied = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID' }, dealerToken)
    assert.equal(dealerDenied.status, 403)
    const otherOrderHidden = await requestJson(`${base}/api/orders/${codOrder.id}`, 'GET', undefined, otherToken)
    assert.equal(otherOrderHidden.status, 404)
    const invalidStatus = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PENDING' }, adminToken)
    assert.equal(invalidStatus.status, 422)
    const invalidReference = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID', transactionReference: 'x'.repeat(101) }, adminToken)
    assert.equal(invalidReference.status, 422)

    const reference = `COD-${marker.slice(0, 12)}`
    const collected = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID', transactionReference: reference }, adminToken)
    assert.equal(collected.status, 200)
    assert.equal(collected.body.data.order.paymentStatus, 'PAID')
    assert.ok((await prisma.notification.findFirst({ where: { userId: customerId, type: 'COD_PAYMENT_PAID', entityId: codOrder.id } })))
    assert.equal(collected.body.data.order.transactionReference, reference)
    assert.ok(collected.body.data.order.paymentDate)
    const savedPayment = await prisma.order.findUniqueOrThrow({ where: { id: codOrder.id } })
    assert.equal(savedPayment.paymentStatus, 'PAID')
    assert.equal(savedPayment.transactionReference, reference)
    assert.ok(savedPayment.paymentDate instanceof Date)

    const ownDetails = await requestJson(`${base}/api/orders/${codOrder.id}`, 'GET', undefined, customerToken)
    assert.equal(ownDetails.status, 200)
    assert.equal(ownDetails.body.data.order.paymentStatus, 'PAID')
    const repeatCollection = await requestJson(`${base}/api/orders/${codOrder.id}/payment`, 'PATCH', { status: 'PAID' }, adminToken)
    assert.equal(repeatCollection.status, 409)

    const nonCodResponse = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: product.id, quantity: 1 }], paymentMethod: 'UPI',
    }, customerToken)
    assert.equal(nonCodResponse.status, 422)
    assert.equal(nonCodResponse.body.errors.paymentMethod, 'Only CASH_ON_DELIVERY is supported.')

    const defaultMethodOrder = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: product.id, quantity: 1 }],
    }, dealerToken)
    assert.equal(defaultMethodOrder.status, 201)
    orderIds.push(defaultMethodOrder.body.data.order.id)
    assert.equal(defaultMethodOrder.body.data.order.paymentMethod, 'CASH_ON_DELIVERY')
    assert.equal(defaultMethodOrder.body.data.order.paymentStatus, 'PENDING')

    const adminOrders = await requestJson(`${base}/api/orders?limit=20`, 'GET', undefined, adminToken)
    assert.equal(adminOrders.status, 200)
    const listedPaidOrder = adminOrders.body.data.find((order) => order.id === codOrder.id)
    assert.equal(listedPaidOrder.paymentStatus, 'PAID')
    assert.equal(listedPaidOrder.transactionReference, reference)
    assert.ok(listedPaidOrder.paymentDate)
  } finally {
    if (orderIds.length || userIds.length) await prisma.notification.deleteMany({ where: { entityId: { in: [...orderIds, ...userIds] } } })
    if (productIds.length) await prisma.inventoryTransaction.deleteMany({ where: { productId: { in: productIds } } })
    if (orderIds.length) await prisma.order.deleteMany({ where: { id: { in: orderIds } } })
    if (productIds.length) {
      await prisma.inventory.deleteMany({ where: { productId: { in: productIds } } })
      await prisma.product.deleteMany({ where: { id: { in: productIds } } })
    }
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

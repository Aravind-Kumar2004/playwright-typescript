import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { orderRouter } from '../dist/routes/order.routes.js'
import { inventoryRouter } from '../dist/routes/inventory.routes.js'
import { errorHandler } from '../dist/middleware/errorHandler.middleware.js'
import { notFoundHandler } from '../dist/middleware/notFound.middleware.js'

const prisma = new PrismaClient()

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

const testApp = express()
testApp.use(express.json())
testApp.use('/api/auth', authRouter)
testApp.use('/api/orders', orderRouter)
testApp.use('/api/inventory', inventoryRouter)
testApp.use(notFoundHandler)
testApp.use(errorHandler)

async function register(base, name, email, phone, role, token) {
  const body = {
    name,
    email,
    phone,
    password: 'OrderTestPass123!',
    role,
    ...(role === 'DEALER' && { businessName: `${name} Shop`, businessAddress: '10 Test Road, Pondicherry' }),
  }
  return requestJson(`${base}/api/auth/register`, 'POST', body, token)
}

async function login(base, email) {
  return requestJson(`${base}/api/auth/login`, 'POST', { email, password: 'OrderTestPass123!' })
}

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before order integration tests')
  assert.ok(process.env.JWT_SECRET?.length >= 32, 'Configure JWT_SECRET before order integration tests')
  await prisma.$connect()
  const server = testApp.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const categoryName = `Order API ${marker}`
  const customerEmail = `order-customer-${marker}@autovolt.test`
  const otherCustomerEmail = `order-other-${marker}@autovolt.test`
  const dealerEmail = `order-dealer-${marker}@autovolt.test`
  const pendingDealerEmail = `order-pending-dealer-${marker}@autovolt.test`
  const phoneDigits = marker.replaceAll('-', '').replace(/\D/g, '')
  const accountPhones = [customerEmail, otherCustomerEmail, dealerEmail, pendingDealerEmail].map((_, index) => `${6 + index}${phoneDigits.slice(index * 9, index * 9 + 9).padEnd(9, String(index + 1))}`)
  const productIds = []
  const userIds = []
  const orderIds = []
  let categoryId

  try {
    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    })
    assert.equal(adminLogin.status, 200)
    const adminToken = adminLogin.body.data.accessToken

    const customerRegistration = await register(base, 'Order Customer', customerEmail, accountPhones[0], 'CUSTOMER')
    const otherRegistration = await register(base, 'Other Customer', otherCustomerEmail, accountPhones[1], 'CUSTOMER')
    const dealerRegistration = await register(base, 'Approved Test Dealer', dealerEmail, accountPhones[2], 'DEALER')
    const pendingRegistration = await register(base, 'Pending Test Dealer', pendingDealerEmail, accountPhones[3], 'DEALER')
    for (const result of [customerRegistration, otherRegistration, dealerRegistration, pendingRegistration]) assert.equal(result.status, 201)
    const customerId = customerRegistration.body.data.user.id
    const otherCustomerId = otherRegistration.body.data.user.id
    const dealerId = dealerRegistration.body.data.user.id
    const pendingDealerId = pendingRegistration.body.data.user.id
    userIds.push(customerId, otherCustomerId, dealerId, pendingDealerId)
    await prisma.user.update({ where: { id: dealerId }, data: { status: 'ACTIVE' } })

    const customerLogin = await login(base, customerEmail)
    const otherCustomerLogin = await login(base, otherCustomerEmail)
    const dealerLogin = await login(base, dealerEmail)
    assert.equal(customerLogin.status, 200)
    assert.equal(otherCustomerLogin.status, 200)
    assert.equal(dealerLogin.status, 200)
    const customerToken = customerLogin.body.data.accessToken
    const otherCustomerToken = otherCustomerLogin.body.data.accessToken
    const dealerToken = dealerLogin.body.data.accessToken
    const pendingToken = jwt.sign({}, process.env.JWT_SECRET, { subject: pendingDealerId, expiresIn: '1h' })

    const category = await prisma.category.create({ data: { name: categoryName } })
    categoryId = category.id
    const firstProduct = await prisma.product.create({
      data: {
        name: 'Order Test Battery One', brand: 'OrderVolt', modelNumber: `ORD-${marker.slice(0, 8)}`,
        voltage: 12, capacityAh: '60.00', retailPrice: '500.00', wholesalePrice: '400.00', categoryId,
        inventory: { create: { quantity: 10 } },
      },
    })
    const secondProduct = await prisma.product.create({
      data: {
        name: 'Order Test Battery Two', brand: 'OrderVolt', modelNumber: `ORD-${marker.slice(8, 16)}`,
        voltage: 12, capacityAh: '80.00', retailPrice: '1000.00', wholesalePrice: '800.00', categoryId,
        inventory: { create: { quantity: 5 } },
      },
    })
    productIds.push(firstProduct.id, secondProduct.id)

    const unauthenticated = await requestJson(`${base}/api/orders`, 'POST', { items: [{ productId: firstProduct.id, quantity: 1 }] })
    assert.equal(unauthenticated.status, 401)
    const pendingDenied = await requestJson(`${base}/api/orders`, 'POST', { items: [{ productId: firstProduct.id, quantity: 1 }] }, pendingToken)
    assert.equal(pendingDenied.status, 403)

    const customerOrderResponse = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: firstProduct.id, quantity: 2 }, { productId: secondProduct.id, quantity: 1 }],
      retailPrice: 0,
      itemsTotal: 0,
    }, customerToken)
    assert.equal(customerOrderResponse.status, 201)
    const customerOrder = customerOrderResponse.body.data.order
    orderIds.push(customerOrder.id)
    assert.match(customerOrder.orderNumber, /^AV-\d{8}-[A-F0-9]{12}$/)
    assert.equal(Number(customerOrder.totalAmount), 2000)
    assert.equal(customerOrder.paymentMethod, 'CASH_ON_DELIVERY')
    assert.equal(customerOrder.paymentStatus, 'PENDING')
    assert.equal(customerOrder.orderStatus, 'PENDING')
    assert.ok((await prisma.notification.findFirst({ where: { userId: customerId, type: 'ORDER_PLACED', entityId: customerOrder.id } })))
    assert.ok((await prisma.notification.findFirst({ where: { recipientRole: 'ADMIN', type: 'NEW_ORDER_PLACED', entityId: customerOrder.id } })))
    assert.deepEqual(customerOrder.items.map((item) => Number(item.unitPrice)), [500, 1000])
    assert.deepEqual(customerOrder.items.map((item) => Number(item.subtotal)), [1000, 1000])

    const invalidProduct = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: 'missing-product-id', quantity: 1 }],
    }, customerToken)
    assert.equal(invalidProduct.status, 404)
    const insufficient = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: secondProduct.id, quantity: 99 }],
    }, customerToken)
    assert.equal(insufficient.status, 409)
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: secondProduct.id } })).quantity, 4)

    const customerOrders = await requestJson(`${base}/api/orders/my-orders?page=1&limit=10`, 'GET', undefined, customerToken)
    assert.equal(customerOrders.status, 200)
    assert.equal(customerOrders.body.pagination.total, 1)
    assert.equal(customerOrders.body.data[0].id, customerOrder.id)
    const anotherUsersList = await requestJson(`${base}/api/orders/my-orders`, 'GET', undefined, otherCustomerToken)
    assert.equal(anotherUsersList.body.pagination.total, 0)
    const ownDetails = await requestJson(`${base}/api/orders/${customerOrder.id}`, 'GET', undefined, customerToken)
    assert.equal(ownDetails.status, 200)
    assert.equal(ownDetails.body.data.order.items.length, 2)
    const anotherUsersDetails = await requestJson(`${base}/api/orders/${customerOrder.id}`, 'GET', undefined, otherCustomerToken)
    assert.equal(anotherUsersDetails.status, 404)
    const customerAdminListingDenied = await requestJson(`${base}/api/orders`, 'GET', undefined, customerToken)
    assert.equal(customerAdminListingDenied.status, 403)

    const confirmed = await requestJson(`${base}/api/orders/${customerOrder.id}/status`, 'PATCH', { status: 'CONFIRMED' }, adminToken)
    assert.equal(confirmed.status, 200)
    assert.ok((await prisma.notification.findFirst({ where: { userId: customerId, type: 'ORDER_CONFIRMED', entityId: customerOrder.id } })))
    const invalidTransition = await requestJson(`${base}/api/orders/${customerOrder.id}/status`, 'PATCH', { status: 'SHIPPED' }, adminToken)
    assert.equal(invalidTransition.status, 409)
    const customerCancelled = await requestJson(`${base}/api/orders/${customerOrder.id}/cancel`, 'PATCH', undefined, customerToken)
    assert.equal(customerCancelled.status, 200)
    assert.equal(customerCancelled.body.data.order.orderStatus, 'CANCELLED')
    const duplicateCancellation = await requestJson(`${base}/api/orders/${customerOrder.id}/cancel`, 'PATCH', undefined, customerToken)
    assert.equal(duplicateCancellation.status, 409)
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: firstProduct.id } })).quantity, 10)
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: secondProduct.id } })).quantity, 5)

    const dealerOrderResponse = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: firstProduct.id, quantity: 1 }],
    }, dealerToken)
    assert.equal(dealerOrderResponse.status, 201)
    const dealerOrder = dealerOrderResponse.body.data.order
    orderIds.push(dealerOrder.id)
    assert.ok(await prisma.notification.findFirst({ where: { userId: dealerId, type: 'NEW_ORDER_RECEIVED', entityId: dealerOrder.id } }))
    assert.equal(Number(dealerOrder.totalAmount), 400)
    assert.equal(Number(dealerOrder.items[0].unitPrice), 400)
    const dealerOwnOrders = await requestJson(`${base}/api/orders/my-orders`, 'GET', undefined, dealerToken)
    assert.equal(dealerOwnOrders.body.pagination.total, 1)
    const dealerCancelled = await requestJson(`${base}/api/orders/${dealerOrder.id}/cancel`, 'PATCH', undefined, dealerToken)
    assert.equal(dealerCancelled.status, 200)
    assert.ok(await prisma.notification.findFirst({ where: { userId: dealerId, type: 'ORDER_STATUS_UPDATED', entityId: dealerOrder.id } }))
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: firstProduct.id } })).quantity, 10)

    const dealerOrderForAdminCancelResponse = await requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: firstProduct.id, quantity: 1 }],
    }, dealerToken)
    assert.equal(dealerOrderForAdminCancelResponse.status, 201)
    const dealerOrderForAdminCancel = dealerOrderForAdminCancelResponse.body.data.order
    orderIds.push(dealerOrderForAdminCancel.id)
    const adminCancelled = await requestJson(`${base}/api/orders/${dealerOrderForAdminCancel.id}/status`, 'PATCH', { status: 'CANCELLED' }, adminToken)
    assert.equal(adminCancelled.status, 200)
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: firstProduct.id } })).quantity, 10)

    const concurrentResponses = await Promise.all([1, 2].map(() => requestJson(`${base}/api/orders`, 'POST', {
      items: [{ productId: firstProduct.id, quantity: 6 }],
    }, customerToken)))
    const successfulConcurrent = concurrentResponses.filter((result) => result.status === 201)
    const failedConcurrent = concurrentResponses.filter((result) => result.status === 409)
    assert.equal(successfulConcurrent.length, 1)
    assert.equal(failedConcurrent.length, 1)
    const concurrentOrder = successfulConcurrent[0].body.data.order
    orderIds.push(concurrentOrder.id)
    assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { productId: firstProduct.id } })).quantity, 4)

    let progressedOrder = concurrentOrder
    for (const status of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED']) {
      const result = await requestJson(`${base}/api/orders/${concurrentOrder.id}/status`, 'PATCH', { status }, adminToken)
      assert.equal(result.status, 200)
      progressedOrder = result.body.data.order
    }
    assert.equal(progressedOrder.orderStatus, 'DELIVERED')
    assert.ok(await prisma.notification.findFirst({ where: { userId: customerId, type: 'ORDER_DELIVERED', entityId: concurrentOrder.id } }))
    const deliveredCancellation = await requestJson(`${base}/api/orders/${concurrentOrder.id}/cancel`, 'PATCH', undefined, customerToken)
    assert.equal(deliveredCancellation.status, 409)

    const today = new Date().toISOString().slice(0, 10)
    const adminOrders = await requestJson(
      `${base}/api/orders?search=${encodeURIComponent(customerOrder.orderNumber)}&status=CANCELLED&userId=${customerId}&from=${today}&to=${today}&page=1&limit=10`,
      'GET', undefined, adminToken,
    )
    assert.equal(adminOrders.status, 200)
    assert.equal(adminOrders.body.pagination.total, 1)
    assert.equal(adminOrders.body.data[0].id, customerOrder.id)
    const adminCanViewDealerOrder = await requestJson(`${base}/api/orders/${dealerOrder.id}`, 'GET', undefined, adminToken)
    assert.equal(adminCanViewDealerOrder.status, 200)

    const history = await requestJson(`${base}/api/inventory/${firstProduct.id}/history`, 'GET', undefined, adminToken)
    assert.equal(history.status, 200)
    assert.ok(history.body.data.transactions.some((transaction) => transaction.reason.includes(customerOrder.orderNumber)))
  } finally {
    if (orderIds.length || userIds.length) await prisma.notification.deleteMany({ where: { entityId: { in: [...orderIds, ...userIds] } } })
    if (productIds.length) {
      await prisma.inventoryTransaction.deleteMany({ where: { productId: { in: productIds } } })
    }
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

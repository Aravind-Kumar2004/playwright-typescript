import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
import { categoryRouter } from '../dist/routes/category.routes.js'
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
  return { status: response.status, body: response.status === 204 ? undefined : await response.json(), headers: response.headers }
}

const testApp = express()
testApp.use(express.json())
testApp.use('/api/auth', authRouter)
testApp.use('/api/products', productRouter)
testApp.use('/api/categories', categoryRouter)
testApp.use(notFoundHandler)
testApp.use(errorHandler)

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before product integration tests')
  await prisma.$connect()
  const server = testApp.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const categoryName = `Product API ${marker}`
  const customerEmail = `product-customer-${marker}@autovolt.test`
  const dealerEmail = `product-dealer-${marker}@autovolt.test`
  const modelNumber = `API-${marker.slice(0, 8)}`
  const customerPhone = `9${String(Date.now()).slice(-9)}`
  const dealerPhone = `8${String(Date.now() + 1).slice(-9)}`
  let categoryId
  let productId
  let customerId
  let dealerId
  let orderId

  try {
    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    })
    assert.equal(adminLogin.status, 200)
    const adminToken = adminLogin.body.data.accessToken

    const category = await prisma.category.create({ data: { name: categoryName } })
    categoryId = category.id

    const customerRegistration = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Product API Customer', email: customerEmail, phone: customerPhone, password: 'CustomerPass123!', role: 'CUSTOMER',
    })
    assert.equal(customerRegistration.status, 201)
    customerId = customerRegistration.body.data.user.id
    const customerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: customerEmail, password: 'CustomerPass123!' })
    assert.equal(customerLogin.status, 200)
    const customerToken = customerLogin.body.data.accessToken

    const dealerRegistration = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Product API Dealer', email: dealerEmail, phone: dealerPhone, password: 'DealerPass123!', role: 'DEALER',
      businessName: 'Product Test Shop', businessAddress: '15 Market Road, Pondicherry',
    })
    assert.equal(dealerRegistration.status, 201)
    dealerId = dealerRegistration.body.data.user.id
    await prisma.user.update({ where: { id: dealerId }, data: { status: 'ACTIVE' } })
    const dealerLogin = await requestJson(`${base}/api/auth/login`, 'POST', { email: dealerEmail, password: 'DealerPass123!' })
    assert.equal(dealerLogin.status, 200)
    const dealerToken = dealerLogin.body.data.accessToken
    const dealerCookie = dealerLogin.headers.get('set-cookie')?.split(';')[0]

    const productInput = {
      name: `Product API Sample ${marker.slice(0, 6)}`,
      brand: 'TestVolt',
      modelNumber,
      description: 'Created by the product API integration test.',
      voltage: 12,
      capacityAh: 65,
      retailPrice: 8500,
      wholesalePrice: 7400,
      categoryId,
    }
    const createDenied = await requestJson(`${base}/api/products`, 'POST', productInput, customerToken)
    assert.equal(createDenied.status, 403)
    const created = await requestJson(`${base}/api/products`, 'POST', productInput, adminToken)
    assert.equal(created.status, 201)
    productId = created.body.data.product.id
    assert.equal(created.body.data.product.inventory.quantity, 0)
    assert.equal(created.body.data.product.isActive, true)
    const duplicateModel = await requestJson(`${base}/api/products`, 'POST', productInput, adminToken)
    assert.equal(duplicateModel.status, 409)
    const invalidProduct = await requestJson(`${base}/api/products`, 'POST', {
      ...productInput, modelNumber: `${modelNumber}-INVALID`, retailPrice: 6000, wholesalePrice: 6500,
    }, adminToken)
    assert.equal(invalidProduct.status, 422)

    const publicList = await requestJson(`${base}/api/products?page=1&limit=2`)
    assert.equal(publicList.status, 200)
    assert.equal(publicList.body.pagination.page, 1)
    assert.equal(publicList.body.pagination.limit, 2)
    assert.ok(publicList.body.data.every((product) => !('wholesalePrice' in product)))
    const publicById = await requestJson(`${base}/api/products/${productId}`)
    assert.equal(publicById.status, 200)
    assert.equal(publicById.body.data.product.category.id, categoryId)
    assert.equal(publicById.body.data.product.inventory.quantity, 0)
    assert.equal('retailPrice' in publicById.body.data.product, true)
    assert.equal('wholesalePrice' in publicById.body.data.product, false)

    const customerPrices = await requestJson(`${base}/api/products/${productId}`, 'GET', undefined, customerToken)
    assert.equal('retailPrice' in customerPrices.body.data.product, true)
    assert.equal('wholesalePrice' in customerPrices.body.data.product, false)
    const dealerPrices = await requestJson(`${base}/api/products/${productId}`, 'GET', undefined, dealerToken)
    assert.equal('retailPrice' in dealerPrices.body.data.product, false)
    assert.equal('wholesalePrice' in dealerPrices.body.data.product, true)
    const dealerCatalogue = await requestJson(`${base}/api/products?limit=100`, 'GET', undefined, undefined, dealerCookie)
    assert.equal(dealerCatalogue.status, 200)
    assert.equal('retailPrice' in dealerCatalogue.body.data.find((product) => product.id === productId), false)
    assert.equal('wholesalePrice' in dealerCatalogue.body.data.find((product) => product.id === productId), true)
    const adminPrices = await requestJson(`${base}/api/products/${productId}`, 'GET', undefined, adminToken)
    assert.equal('retailPrice' in adminPrices.body.data.product, true)
    assert.equal('wholesalePrice' in adminPrices.body.data.product, true)

    for (const searchTerm of [modelNumber, 'TestVolt', productInput.name]) {
      const search = await requestJson(`${base}/api/products?search=${encodeURIComponent(searchTerm)}`)
      assert.equal(search.status, 200)
      assert.ok(search.body.data.some((product) => product.id === productId))
    }
    const categoryFilter = await requestJson(`${base}/api/products?categoryId=${categoryId}`)
    assert.equal(categoryFilter.status, 200)
    assert.deepEqual(categoryFilter.body.data.map((product) => product.id), [productId])
    const categories = await requestJson(`${base}/api/categories`)
    assert.ok(categories.body.data.categories.some((item) => item.id === categoryId))

    const updated = await requestJson(`${base}/api/products/${productId}`, 'PUT', {
      name: 'Updated Product API Sample', retailPrice: 8800, wholesalePrice: 7600,
    }, adminToken)
    assert.equal(updated.status, 200)
    assert.equal(updated.body.data.product.name, 'Updated Product API Sample')
    assert.equal(Number(updated.body.data.product.retailPrice), 8800)

    const dealerModify = await requestJson(`${base}/api/products/${productId}`, 'PUT', { name: 'Unauthorized update' }, dealerToken)
    assert.equal(dealerModify.status, 403)
    const dealerDeactivate = await requestJson(`${base}/api/products/${productId}`, 'DELETE', undefined, dealerToken)
    assert.equal(dealerDeactivate.status, 403)

    const order = await prisma.order.create({
      data: {
        orderNumber: `TEST-${marker}`,
        userId: customerId,
        totalAmount: '8800.00',
        paymentMethod: 'CASH_ON_DELIVERY',
        items: { create: { productId, quantity: 1, unitPrice: '8800.00', subtotal: '8800.00' } },
      },
    })
    orderId = order.id
    const deactivated = await requestJson(`${base}/api/products/${productId}`, 'DELETE', undefined, adminToken)
    assert.equal(deactivated.status, 200)
    assert.equal((await prisma.orderItem.count({ where: { orderId, productId } })), 1)
    assert.equal((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).isActive, false)
    const hiddenProduct = await requestJson(`${base}/api/products/${productId}`)
    assert.equal(hiddenProduct.status, 404)
    const hiddenFromList = await requestJson(`${base}/api/products?categoryId=${categoryId}`)
    assert.deepEqual(hiddenFromList.body.data, [])
    const hiddenCategory = await requestJson(`${base}/api/categories`)
    assert.equal(hiddenCategory.body.data.categories.some((item) => item.id === categoryId), false)
  } finally {
    const relatedIds = [orderId, customerId, dealerId].filter(Boolean)
    if (relatedIds.length) await prisma.notification.deleteMany({ where: { entityId: { in: relatedIds } } })
    if (orderId) await prisma.order.deleteMany({ where: { id: orderId } })
    if (productId) await prisma.product.deleteMany({ where: { id: productId } })
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    await prisma.user.deleteMany({ where: { email: { in: [customerEmail, dealerEmail] } } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

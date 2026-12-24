import 'dotenv/config'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import express from 'express'
import { PrismaClient } from '@prisma/client'
import { authRouter } from '../dist/routes/auth.routes.js'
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
testApp.use('/api/inventory', inventoryRouter)
testApp.use(notFoundHandler)
testApp.use(errorHandler)

async function run() {
  assert.ok(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD, 'Seed the development admin before inventory integration tests')
  await prisma.$connect()
  const server = testApp.listen(0)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = `http://127.0.0.1:${address.port}`
  const marker = randomUUID()
  const categoryName = `Inventory API ${marker}`
  const productModel = `STOCK-${marker.slice(0, 8)}`
  const customerEmail = `inventory-customer-${marker}@autovolt.test`
  const customerPhone = `9${String(Date.now()).slice(-9)}`
  let categoryId
  let productId
  let customerId

  try {
    const adminLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    })
    assert.equal(adminLogin.status, 200)
    const adminToken = adminLogin.body.data.accessToken
    const adminId = adminLogin.body.data.user.id

    const customerRegistration = await requestJson(`${base}/api/auth/register`, 'POST', {
      name: 'Inventory API Customer', email: customerEmail, phone: customerPhone,
      password: 'CustomerPass123!', role: 'CUSTOMER',
    })
    assert.equal(customerRegistration.status, 201)
    customerId = customerRegistration.body.data.user.id
    const customerLogin = await requestJson(`${base}/api/auth/login`, 'POST', {
      email: customerEmail, password: 'CustomerPass123!',
    })
    assert.equal(customerLogin.status, 200)
    const customerToken = customerLogin.body.data.accessToken

    const category = await prisma.category.create({ data: { name: categoryName } })
    categoryId = category.id
    const product = await prisma.product.create({
      data: {
        name: `Inventory API Test ${marker.slice(0, 6)}`,
        brand: 'StockVolt',
        modelNumber: productModel,
        description: 'Inventory integration fixture.',
        voltage: 12,
        capacityAh: '60.00',
        retailPrice: '7000.00',
        wholesalePrice: '6500.00',
        categoryId,
        inventory: { create: { quantity: 5 } },
      },
    })
    productId = product.id

    const unauthenticated = await requestJson(`${base}/api/inventory`)
    assert.equal(unauthenticated.status, 401)
    const customerDenied = await requestJson(`${base}/api/inventory`, 'GET', undefined, customerToken)
    assert.equal(customerDenied.status, 403)
    const customerWriteDenied = await requestJson(`${base}/api/inventory/${productId}`, 'PUT', { quantity: 20 }, customerToken)
    assert.equal(customerWriteDenied.status, 403)

    const allInventory = await requestJson(`${base}/api/inventory?search=${productModel}&page=1&limit=5`, 'GET', undefined, adminToken)
    assert.equal(allInventory.status, 200)
    assert.equal(allInventory.body.pagination.page, 1)
    assert.equal(allInventory.body.data.length, 1)
    assert.equal(allInventory.body.data[0].quantity, 5)
    assert.equal(allInventory.body.data[0].product.brand, 'StockVolt')
    assert.equal(allInventory.body.data[0].product.modelNumber, productModel)
    assert.equal(allInventory.body.data[0].product.category.name, categoryName)

    const inventoryByProduct = await requestJson(`${base}/api/inventory/${productId}`, 'GET', undefined, adminToken)
    assert.equal(inventoryByProduct.status, 200)
    assert.equal(inventoryByProduct.body.data.inventory.quantity, 5)
    assert.equal((await requestJson(`${base}/api/inventory/not-a-product`, 'GET', undefined, adminToken)).status, 404)

    const negativeSet = await requestJson(`${base}/api/inventory/${productId}`, 'PUT', { quantity: -1 }, adminToken)
    assert.equal(negativeSet.status, 422)
    const setStock = await requestJson(`${base}/api/inventory/${productId}`, 'PUT', { quantity: 4, reason: 'Cycle count correction' }, adminToken)
    assert.equal(setStock.status, 200)
    assert.equal(setStock.body.data.inventory.quantity, 4)
    assert.equal(setStock.body.data.transaction.adjustmentType, 'SET')

    const addStock = await requestJson(`${base}/api/inventory/${productId}/adjust`, 'PATCH', {
      adjustmentType: 'ADD', quantity: 3, reason: 'Restock delivery',
    }, adminToken)
    assert.equal(addStock.status, 200)
    assert.equal(addStock.body.data.inventory.quantity, 7)
    const removeStock = await requestJson(`${base}/api/inventory/${productId}/adjust`, 'PATCH', {
      adjustmentType: 'REMOVE', quantity: 2, reason: 'Damaged units',
    }, adminToken)
    assert.equal(removeStock.status, 200)
    assert.equal(removeStock.body.data.inventory.quantity, 5)
    const invalidAdjustment = await requestJson(`${base}/api/inventory/${productId}/adjust`, 'PATCH', {
      adjustmentType: 'ADD', quantity: -2, reason: 'Invalid stock count',
    }, adminToken)
    assert.equal(invalidAdjustment.status, 422)
    const tooMuchRemoval = await requestJson(`${base}/api/inventory/${productId}/adjust`, 'PATCH', {
      adjustmentType: 'REMOVE', quantity: 6, reason: 'Overdraw attempt',
    }, adminToken)
    assert.equal(tooMuchRemoval.status, 409)
    const unchangedStock = await requestJson(`${base}/api/inventory/${productId}`, 'GET', undefined, adminToken)
    assert.equal(unchangedStock.body.data.inventory.quantity, 5)

    const lowDefault = await requestJson(`${base}/api/inventory/low-stock`, 'GET', undefined, adminToken)
    assert.equal(lowDefault.status, 200)
    assert.equal(lowDefault.body.data.threshold, 10)
    assert.ok(lowDefault.body.data.inventory.some((item) => item.productId === productId))
    const lowCustom = await requestJson(`${base}/api/inventory/low-stock?threshold=5`, 'GET', undefined, adminToken)
    assert.equal(lowCustom.status, 200)
    assert.equal(lowCustom.body.data.inventory.some((item) => item.productId === productId), false)
    const lowZero = await requestJson(`${base}/api/inventory/low-stock?threshold=0`, 'GET', undefined, adminToken)
    assert.equal(lowZero.body.data.inventory.some((item) => item.productId === productId), false)

    const history = await requestJson(`${base}/api/inventory/${productId}/history`, 'GET', undefined, adminToken)
    assert.equal(history.status, 200)
    assert.equal(history.body.data.transactions.length, 3)
    assert.ok(history.body.data.transactions.every((transaction) => transaction.createdBy === adminId))
    assert.deepEqual(new Set(history.body.data.transactions.map((transaction) => transaction.adjustmentType)), new Set(['SET', 'ADD', 'REMOVE']))

    const concurrentAdds = await Promise.all([1, 2].map((index) => requestJson(`${base}/api/inventory/${productId}/adjust`, 'PATCH', {
      adjustmentType: 'ADD', quantity: 1, reason: `Concurrent restock ${index}`,
    }, adminToken)))
    for (const result of concurrentAdds) {
      assert.ok(result.status === 200 || result.status === 409)
      if (result.status === 409) assert.equal(result.body.code, 'INVENTORY_CONCURRENT_UPDATE')
    }
    const successfulAdds = concurrentAdds.filter((result) => result.status === 200).length
    const finalStock = await requestJson(`${base}/api/inventory/${productId}`, 'GET', undefined, adminToken)
    assert.equal(finalStock.body.data.inventory.quantity, 5 + successfulAdds)
    const finalHistory = await requestJson(`${base}/api/inventory/${productId}/history`, 'GET', undefined, adminToken)
    assert.equal(finalHistory.body.data.transactions.length, 3 + successfulAdds)
  } finally {
    if (customerId) await prisma.notification.deleteMany({ where: { entityId: customerId } })
    if (productId) {
      await prisma.inventoryTransaction.deleteMany({ where: { productId } })
      await prisma.inventory.deleteMany({ where: { productId } })
      await prisma.product.deleteMany({ where: { id: productId } })
    }
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } })
    if (customerId) await prisma.user.deleteMany({ where: { id: customerId } })
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    await prisma.$disconnect()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})

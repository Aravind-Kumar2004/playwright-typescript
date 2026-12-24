import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { type APIRequestContext, type Page } from '@playwright/test';
import { expect, test } from './fixtures/authenticatedTest';

// Load local test configuration without overriding variables supplied by the shell or CI.
const backendRequire = createRequire(resolve(process.cwd(), 'backend/package.json'));
const dotenv = backendRequire('dotenv') as { config: (options: { path: string; override: boolean }) => void };
dotenv.config({ path: resolve(process.cwd(), 'frontend/.env'), override: false });
dotenv.config({ path: resolve(process.cwd(), 'backend/.env'), override: false });

interface StoredOrder {
  orderStatus: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  paymentDate: Date | null;
  transactionReference: string | null;
}

interface TestDatabaseClient {
  category: {
    findFirst: (args: { select: { id: true } }) => Promise<{ id: string } | null>;
  };
  product: {
    create: (args: { data: {
      name: string;
      brand: string;
      modelNumber: string;
      description: string;
      voltage: number;
      capacityAh: string;
      retailPrice: string;
      wholesalePrice: string;
      categoryId: string;
      inventory: { create: { quantity: number } };
    } }) => Promise<{ id: string }>;
    deleteMany: (args: { where: { id: string } }) => Promise<unknown>;
  };
  inventory: {
    deleteMany: (args: { where: { productId: string } }) => Promise<unknown>;
  };
  inventoryTransaction: {
    deleteMany: (args: { where: { productId: string } }) => Promise<unknown>;
  };
  order: {
    findUnique: (args: { where: { id: string }; select: {
      orderStatus: true;
      paymentStatus: true;
      paymentDate: true;
      transactionReference: true;
    } }) => Promise<StoredOrder | null>;
    deleteMany: (args: { where: { id: string } }) => Promise<unknown>;
  };
  notification: {
    deleteMany: (args: { where: { entityId: { in: string[] } } }) => Promise<unknown>;
  };
  user: {
    deleteMany: (args: { where: { id: string } }) => Promise<unknown>;
  };
  $disconnect: () => Promise<void>;
}

const { PrismaClient } = backendRequire('@prisma/client') as {
  PrismaClient: new () => TestDatabaseClient;
};
const prisma = new PrismaClient();

const databaseUrl = process.env.DATABASE_URL;
const apiBaseUrl = (process.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api').replace(/\/$/, '');

interface OrderFixture {
  api: APIRequestContext;
  customerId: string;
  productId: string;
  productName: string;
  orderId: string;
  orderNumber: string;
}

interface PlaywrightRequestFactory {
  request: {
    newContext: (options: { baseURL: string }) => Promise<APIRequestContext>;
  };
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface CreatedUserResponse extends ApiEnvelope<{ user: { id: string } }> {}
interface LoginResponse extends ApiEnvelope<{ accessToken: string }> {}
interface CreatedOrderResponse extends ApiEnvelope<{ order: { id: string; orderNumber: string } }> {}
interface OrderListResponse extends ApiEnvelope<Array<{
  id: string;
  orderNumber: string;
  orderStatus: StoredOrder['orderStatus'];
}>> {}

const orderStatuses = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;

test.beforeEach(() => {
  test.skip(!databaseUrl, 'Set DATABASE_URL (or configure it in backend/.env) to create and safely clean isolated order fixtures.');
});

async function createOrderFixture(playwright: PlaywrightRequestFactory): Promise<OrderFixture> {
  const api = await playwright.request.newContext({ baseURL: apiBaseUrl });
  const uniqueId = randomUUID();
  const fixture: OrderFixture = {
    api,
    customerId: '',
    productId: '',
    productName: `E2E Orders Battery ${uniqueId}`,
    orderId: '',
    orderNumber: '',
  };

  try {
    const phoneSuffix = randomInt(0, 1_000_000_000).toString().padStart(9, '0');
    const customerEmail = `e2e-orders-${uniqueId}@autovolt.test`;
    const customerPassword = randomBytes(24).toString('base64url');
    const registrationResponse = await api.post(`${apiBaseUrl}/auth/register`, {
      data: {
        name: `E2E Orders Customer ${uniqueId.slice(0, 8)}`,
        email: customerEmail,
        phone: `6${phoneSuffix}`,
        password: customerPassword,
        role: 'CUSTOMER',
      },
    });
    expect(registrationResponse.status(), 'The isolated customer should register successfully.').toBe(201);
    const registration = await registrationResponse.json() as CreatedUserResponse;
    fixture.customerId = registration.data.user.id;

    const loginResponse = await api.post(`${apiBaseUrl}/auth/login`, {
      data: { email: customerEmail, password: customerPassword },
    });
    expect(loginResponse.status(), 'The isolated customer should be able to authenticate for order setup.').toBe(200);
    const login = await loginResponse.json() as LoginResponse;

    const category = await prisma.category.findFirst({ select: { id: true } });
    expect(category, 'A seeded product category is required to create an isolated order product.').toBeTruthy();
    const product = await prisma.product.create({
      data: {
        name: fixture.productName,
        brand: 'E2EVolt',
        modelNumber: `E2E-ORD-${uniqueId}`,
        description: 'Temporary Playwright Admin Orders fixture.',
        voltage: 12,
        capacityAh: '60',
        retailPrice: '12500',
        wholesalePrice: '11000',
        categoryId: category!.id,
        inventory: { create: { quantity: 10 } },
      },
    });
    fixture.productId = product.id;

    const orderResponse = await api.post(`${apiBaseUrl}/orders`, {
      headers: { Authorization: `Bearer ${login.data.accessToken}` },
      data: { items: [{ productId: fixture.productId, quantity: 2 }] },
    });
    expect(orderResponse.status(), 'The isolated customer order should be created through the backend order workflow.').toBe(201);
    const order = await orderResponse.json() as CreatedOrderResponse;
    fixture.orderId = order.data.order.id;
    fixture.orderNumber = order.data.order.orderNumber;
    return fixture;
  } catch (error: unknown) {
    await cleanupOrderFixture(fixture);
    throw error;
  }
}

async function cleanupOrderFixture(fixture: OrderFixture) {
  try {
    const notificationEntityIds = [fixture.orderId, fixture.customerId].filter(Boolean);
    if (notificationEntityIds.length) {
      await prisma.notification.deleteMany({ where: { entityId: { in: notificationEntityIds } } });
    }
    if (fixture.productId) {
      // Order placement and cancellation can create transactions tied to both this product and customer.
      await prisma.inventoryTransaction.deleteMany({ where: { productId: fixture.productId } });
    }
    if (fixture.orderId) await prisma.order.deleteMany({ where: { id: fixture.orderId } });
    if (fixture.productId) {
      await prisma.inventory.deleteMany({ where: { productId: fixture.productId } });
      await prisma.product.deleteMany({ where: { id: fixture.productId } });
    }
    if (fixture.customerId) await prisma.user.deleteMany({ where: { id: fixture.customerId } });
  } finally {
    await fixture.api.dispose();
  }
}

async function readStoredOrder(orderId: string): Promise<StoredOrder> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { orderStatus: true, paymentStatus: true, paymentDate: true, transactionReference: true },
  });
  expect(order, `Expected test-owned order ${orderId} to remain in PostgreSQL.`).not.toBeNull();
  return order!;
}

async function openOrdersPage(page: Page) {
  const responsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/orders' &&
      response.request().method() === 'GET' &&
      url.searchParams.get('page') === '1' &&
      url.searchParams.get('limit') === '20';
  });
  await page.goto('/admin/orders');
  const response = await responsePromise;
  expect(response.ok(), 'The Admin Orders API should load successfully.').toBeTruthy();
  return await response.json() as OrderListResponse;
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('admin can open Orders and view database-backed order rows', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);

  try {
    const ordersResponse = await openOrdersPage(adminPage);
    await expect(adminPage.getByRole('heading', { name: 'Orders' })).toBeVisible();
    await expect(adminPage.getByTestId('admin-orders-page')).toBeVisible();
    expect(ordersResponse.data.some((order) => order.id === fixture.orderId)).toBeTruthy();

    const row = adminPage.getByTestId(`admin-order-row-${fixture.orderNumber}`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(fixture.productName);
    expect(await readStoredOrder(fixture.orderId)).toMatchObject({ orderStatus: 'PENDING', paymentStatus: 'PENDING' });
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

test('admin can filter orders by status', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);

  try {
    await openOrdersPage(adminPage);
    const filteredResponsePromise = adminPage.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === '/api/orders' &&
        response.request().method() === 'GET' &&
        url.searchParams.get('status') === 'PENDING';
    });
    await adminPage.getByTestId('admin-order-status-filter').selectOption('PENDING');
    const filteredResponse = await filteredResponsePromise;
    expect(filteredResponse.ok(), 'The filtered Admin Orders request should succeed.').toBeTruthy();
    const filteredOrders = await filteredResponse.json() as OrderListResponse;

    expect(filteredOrders.data.some((order) => order.id === fixture.orderId)).toBeTruthy();
    expect(filteredOrders.data.every((order) => order.orderStatus === 'PENDING')).toBeTruthy();
    await expect(adminPage.getByTestId(`admin-order-row-${fixture.orderNumber}`)).toBeVisible();
    await expect(adminPage.getByTestId('admin-order-status-filter')).toHaveValue('PENDING');
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

test('admin can open an isolated order and verify items and payment details', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);

  try {
    await openOrdersPage(adminPage);
    await adminPage.getByTestId(`view-order-${fixture.orderNumber}`).click();

    const details = adminPage.getByTestId('admin-order-details');
    await expect(details).toBeVisible();
    await expect(details).toContainText(fixture.orderNumber);
    await expect(details.getByTestId(`order-detail-item-${fixture.productId}`)).toContainText(fixture.productName);
    await expect(details.getByTestId('order-detail-item-' + fixture.productId)).toContainText('2');
    await expect(details.getByTestId('order-payment-details')).toContainText('Cash on Delivery');
    await expect(details.getByTestId('order-payment-status')).toHaveText('PENDING');
    await expect(details.getByTestId('order-payment-date')).toHaveText('Not collected');
    await expect(details.getByTestId('order-detail-total')).toContainText('25,000');

    expect(await readStoredOrder(fixture.orderId)).toMatchObject({ orderStatus: 'PENDING', paymentStatus: 'PENDING' });
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

test('admin can progress an isolated order through valid statuses and verify persisted changes', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);

  try {
    await openOrdersPage(adminPage);
    const statusSelect = adminPage.getByTestId(`order-status-${fixture.orderNumber}`);

    for (const status of orderStatuses) {
      const responsePromise = adminPage.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === `/api/orders/${fixture.orderId}/status` && response.request().method() === 'PATCH';
      });
      await statusSelect.selectOption(status);
      const response = await responsePromise;
      expect(response.ok(), `The valid ${status} status transition should succeed.`).toBeTruthy();
      await expect(adminPage.getByTestId('admin-order-action-success')).toContainText(status[0] + status.slice(1).toLowerCase());
      expect(await readStoredOrder(fixture.orderId)).toMatchObject({ orderStatus: status });
    }
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

test('admin cannot perform an invalid order status transition', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);

  try {
    await openOrdersPage(adminPage);
    const responsePromise = adminPage.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === `/api/orders/${fixture.orderId}/status` && response.request().method() === 'PATCH';
    });
    await adminPage.getByTestId(`order-status-${fixture.orderNumber}`).selectOption('SHIPPED');
    const response = await responsePromise;
    expect(response.status()).toBe(409);
    await expect(adminPage.getByTestId('admin-order-action-error')).toHaveText('Order cannot transition from PENDING to SHIPPED.');
    await expect(adminPage.getByTestId(`order-status-${fixture.orderNumber}`)).toHaveValue('PENDING');
    expect(await readStoredOrder(fixture.orderId)).toMatchObject({ orderStatus: 'PENDING' });
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

test('admin can record COD payment and verify persisted payment details', async ({ adminPage, playwright }) => {
  const fixture = await createOrderFixture(playwright);
  const transactionReference = `E2E-COD-${randomUUID()}`;

  try {
    await openOrdersPage(adminPage);
    await adminPage.getByTestId(`view-order-${fixture.orderNumber}`).click();
    await expect(adminPage.getByTestId('admin-cod-payment-form')).toBeVisible();
    await adminPage.getByTestId('cod-payment-reference').fill(transactionReference);

    const responsePromise = adminPage.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === `/api/orders/${fixture.orderId}/payment` && response.request().method() === 'PATCH';
    });
    await adminPage.getByTestId('mark-cod-paid').click();
    const response = await responsePromise;
    expect(response.ok(), 'The COD payment update should succeed.').toBeTruthy();

    await expect(adminPage.getByTestId('admin-order-action-success')).toContainText('Cash payment recorded');
    await expect(adminPage.getByTestId('order-payment-status')).toHaveText('PAID');
    await expect(adminPage.getByTestId('order-payment-date')).not.toHaveText('Not collected');
    await expect(adminPage.getByTestId('order-payment-reference')).toHaveText(transactionReference);
    expect(await readStoredOrder(fixture.orderId)).toMatchObject({
      paymentStatus: 'PAID',
      transactionReference,
    });
    expect((await readStoredOrder(fixture.orderId)).paymentDate).toBeInstanceOf(Date);
  } finally {
    await cleanupOrderFixture(fixture);
  }
});

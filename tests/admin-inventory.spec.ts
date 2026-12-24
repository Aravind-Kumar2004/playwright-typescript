import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { afterAll, type Page } from '@playwright/test';
import { expect, test } from './fixtures/authenticatedTest';

// Resolve backend-only dependencies from the backend package and load its local
// database configuration without printing or overriding already-set variables.
const backendRequire = createRequire(resolve(process.cwd(), 'backend/package.json'));
const dotenv = backendRequire('dotenv') as { config: (options: { path: string; override: boolean }) => void };
dotenv.config({ path: resolve(process.cwd(), 'frontend/.env'), override: false });
dotenv.config({ path: resolve(process.cwd(), 'backend/.env'), override: false });

interface TestDatabaseClient {
  inventory: {
    update: (args: { where: { productId: string }; data: { quantity: number } }) => Promise<unknown>;
    deleteMany: (args: { where: { productId: string } }) => Promise<unknown>;
  };
  inventoryTransaction: {
    deleteMany: (args: { where: { productId: string } }) => Promise<unknown>;
  };
  product: {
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

interface InventoryFixture {
  id: string;
  name: string;
  modelNumber: string;
}

interface InventoryApiRecord {
  productId: string;
  quantity: number;
  product?: { isActive: boolean };
}

interface TransactionApiRecord {
  adjustmentType: 'SET' | 'ADD' | 'REMOVE';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
}

test.beforeEach(() => {
  test.skip(!databaseUrl, 'Set DATABASE_URL (or configure it in backend/.env) to create and safely clean isolated inventory fixtures.');
});

async function createInventoryFixture(page: Page, initialStock = 0): Promise<InventoryFixture> {
  const categoriesResponse = await page.request.get(`${apiBaseUrl}/categories`);
  expect(categoriesResponse.ok(), 'The categories API should provide a category for the isolated test product.').toBeTruthy();
  const categoriesBody = await categoriesResponse.json() as { data: { categories: Array<{ id: string }> } };
  const categoryId = categoriesBody.data.categories[0]?.id;
  expect(categoryId, 'At least one product category must exist to create an isolated inventory fixture.').toBeTruthy();

  const uniqueId = randomUUID();
  const name = `E2E Inventory ${uniqueId}`;
  const modelNumber = `E2E-INV-${uniqueId}`;
  const createResponse = await page.request.post(`${apiBaseUrl}/products`, {
    data: {
      name,
      brand: 'E2EVolt',
      modelNumber,
      description: 'Temporary Playwright inventory fixture.',
      voltage: 12,
      capacityAh: '60',
      retailPrice: '10000',
      wholesalePrice: '9000',
      categoryId,
    },
  });
  expect(createResponse.status(), 'The admin products API should create the isolated fixture product.').toBe(201);
  const createBody = await createResponse.json() as { data: { product: { id: string } } };
  const fixture = { id: createBody.data.product.id, name, modelNumber };

  try {
    if (initialStock > 0) {
      // Seed starting inventory directly so the UI actions under test are the
      // only actions that create transaction history.
      await prisma.inventory.update({ where: { productId: fixture.id }, data: { quantity: initialStock } });
    }
    return fixture;
  } catch (error: unknown) {
    await cleanupInventoryFixture(fixture.id);
    throw error;
  }
}

async function cleanupInventoryFixture(productId: string) {
  // Match backend inventory integration-test cleanup order and restrict every
  // deletion to this test's unique product ID.
  await prisma.inventoryTransaction.deleteMany({ where: { productId } });
  await prisma.inventory.deleteMany({ where: { productId } });
  await prisma.product.deleteMany({ where: { id: productId } });
}

async function readInventory(page: Page, productId: string): Promise<InventoryApiRecord> {
  const response = await page.request.get(`${apiBaseUrl}/inventory/${encodeURIComponent(productId)}`);
  expect(response.ok(), `Inventory API should return database stock for ${productId}.`).toBeTruthy();
  const body = await response.json() as { data: { inventory: InventoryApiRecord } };
  return body.data.inventory;
}

async function readHistory(page: Page, productId: string): Promise<TransactionApiRecord[]> {
  const response = await page.request.get(`${apiBaseUrl}/inventory/${encodeURIComponent(productId)}/history`);
  expect(response.ok(), `Inventory history API should return transactions for ${productId}.`).toBeTruthy();
  const body = await response.json() as { data: { transactions: TransactionApiRecord[] } };
  return body.data.transactions;
}

async function removeFixtureAfter(fixture: InventoryFixture, action: () => Promise<void>) {
  try {
    await action();
  } finally {
    await cleanupInventoryFixture(fixture.id);
  }
}

afterAll(async () => {
  await prisma.$disconnect();
});

test('admin can open Inventory and view database-backed products', async ({ adminPage }) => {
  const inventoryResponsePromise = adminPage.waitForResponse((response) =>
    response.url().includes('/api/inventory?page=1&limit=100') && response.request().method() === 'GET' && response.ok(),
  );
  await adminPage.goto('/admin/inventory');
  const inventoryResponse = await inventoryResponsePromise;
  const inventoryBody = await inventoryResponse.json() as { data: InventoryApiRecord[] };

  await expect(adminPage.getByRole('heading', { name: 'Inventory' })).toBeVisible();
  await expect(adminPage.getByTestId('admin-inventory-page')).toBeVisible();
  expect(inventoryBody.data.length, 'The backend inventory API should return existing products.').toBeGreaterThan(0);

  const firstItem = inventoryBody.data.find((item) => item.product?.isActive);
  expect(firstItem, 'The backend inventory API should return at least one active product.').toBeDefined();
  const firstRow = adminPage.getByTestId(`inventory-row-${firstItem!.productId}`);
  await expect(firstRow).toBeVisible();
  await expect(adminPage.getByTestId(`stock-value-${firstItem!.productId}`)).toContainText(String(firstItem!.quantity));
  expect(await readInventory(adminPage, firstItem!.productId)).toMatchObject({
    productId: firstItem!.productId,
    quantity: firstItem!.quantity,
  });
});

test('admin can set an absolute stock quantity and verify it in the database', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage);

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/inventory');
    const row = adminPage.getByTestId(`inventory-row-${fixture.id}`);
    await expect(row).toBeVisible();
    await adminPage.getByTestId(`stock-input-${fixture.id}`).fill('12');
    await adminPage.getByTestId(`save-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('12');
    expect(await readInventory(adminPage, fixture.id)).toMatchObject({ productId: fixture.id, quantity: 12 });
    expect(await readHistory(adminPage, fixture.id)).toEqual(expect.arrayContaining([
      expect.objectContaining({ adjustmentType: 'SET', quantity: 12, previousStock: 0, newStock: 12 }),
    ]));
  });
});

test('admin can add stock with a reason and verify the database adjustment', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage, 4);
  const reason = `E2E restock ${randomUUID()}`;

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/inventory');
    await adminPage.getByTestId(`adjustment-quantity-${fixture.id}`).fill('3');
    await adminPage.getByTestId(`adjustment-reason-${fixture.id}`).fill(reason);
    await adminPage.getByTestId(`add-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('7');
    expect(await readInventory(adminPage, fixture.id)).toMatchObject({ productId: fixture.id, quantity: 7 });
    expect(await readHistory(adminPage, fixture.id)).toEqual(expect.arrayContaining([
      expect.objectContaining({ adjustmentType: 'ADD', quantity: 3, previousStock: 4, newStock: 7, reason }),
    ]));
  });
});

test('admin can remove stock with a reason and verify the database adjustment', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage, 8);
  const reason = `E2E damaged units ${randomUUID()}`;

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/inventory');
    await adminPage.getByTestId(`adjustment-quantity-${fixture.id}`).fill('3');
    await adminPage.getByTestId(`adjustment-reason-${fixture.id}`).fill(reason);
    await adminPage.getByTestId(`remove-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('5');
    expect(await readInventory(adminPage, fixture.id)).toMatchObject({ productId: fixture.id, quantity: 5 });
    expect(await readHistory(adminPage, fixture.id)).toEqual(expect.arrayContaining([
      expect.objectContaining({ adjustmentType: 'REMOVE', quantity: 3, previousStock: 8, newStock: 5, reason }),
    ]));
  });
});

test('stock adjustment history displays adjustment details and reasons', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage, 5);
  const addReason = `E2E delivery ${randomUUID()}`;
  const removeReason = `E2E count correction ${randomUUID()}`;

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/inventory');
    await adminPage.getByTestId(`adjustment-quantity-${fixture.id}`).fill('4');
    await adminPage.getByTestId(`adjustment-reason-${fixture.id}`).fill(addReason);
    await adminPage.getByTestId(`add-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('9');

    await adminPage.getByTestId(`adjustment-quantity-${fixture.id}`).fill('2');
    await adminPage.getByTestId(`adjustment-reason-${fixture.id}`).fill(removeReason);
    await adminPage.getByTestId(`remove-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('7');

    const transactionRows = adminPage.locator('[data-testid="inventory-transaction"]');
    await adminPage.getByTestId(`inventory-history-toggle-${fixture.id}`).click();
    const historyPanel = adminPage.getByTestId(`inventory-history-${fixture.id}`);
    await expect(historyPanel).toBeVisible();
    await expect(transactionRows).toHaveCount(2);
    await expect(transactionRows.filter({ hasText: addReason })).toContainText('ADD');
    await expect(transactionRows.filter({ hasText: addReason })).toContainText('5');
    await expect(transactionRows.filter({ hasText: addReason })).toContainText('9');
    await expect(transactionRows.filter({ hasText: removeReason })).toContainText('REMOVE');
    await expect(transactionRows.filter({ hasText: removeReason })).toContainText('9');
    await expect(transactionRows.filter({ hasText: removeReason })).toContainText('7');

    const apiHistory = await readHistory(adminPage, fixture.id);
    expect(apiHistory).toEqual(expect.arrayContaining([
      expect.objectContaining({ adjustmentType: 'ADD', reason: addReason, previousStock: 5, newStock: 9 }),
      expect.objectContaining({ adjustmentType: 'REMOVE', reason: removeReason, previousStock: 9, newStock: 7 }),
    ]));
  });
});

test('products with five or fewer units are marked low stock', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage, 5);

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/inventory');
    const lowStockResponse = await adminPage.request.get(`${apiBaseUrl}/inventory/low-stock?threshold=6`);
    expect(lowStockResponse.ok()).toBeTruthy();
    const lowStockBody = await lowStockResponse.json() as { data: { threshold: number; inventory: InventoryApiRecord[] } };
    expect(lowStockBody.data.threshold).toBe(6);
    expect(lowStockBody.data.inventory).toEqual(expect.arrayContaining([
      expect.objectContaining({ productId: fixture.id, quantity: 5 }),
    ]));
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('Low stock');

    await adminPage.getByTestId(`stock-input-${fixture.id}`).fill('6');
    await adminPage.getByTestId(`save-stock-${fixture.id}`).click();
    await expect(adminPage.getByTestId(`stock-value-${fixture.id}`)).toContainText('In stock');
    expect(await readInventory(adminPage, fixture.id)).toMatchObject({ productId: fixture.id, quantity: 6 });
  });
});

test('dashboard displays database products with five or fewer units', async ({ adminPage }) => {
  const fixture = await createInventoryFixture(adminPage, 5);

  await removeFixtureAfter(fixture, async () => {
    await adminPage.goto('/admin/dashboard');
    const lowStockListItem = adminPage.getByTestId('low-stock-product').filter({ hasText: fixture.name });
    await expect(adminPage.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(adminPage.getByText('5 units or fewer')).toBeVisible();
    await expect(lowStockListItem).toContainText('5 left');
    expect(await readInventory(adminPage, fixture.id)).toMatchObject({ productId: fixture.id, quantity: 5 });
  });
});

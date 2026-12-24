import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { expect, test } from './fixtures/authenticatedTest';

test('dealer registration page loads', async ({ page }) => {
  await page.goto('/register');

  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByTestId('register-role-dealer')).toBeVisible();
});

test('dealer can register, receive approval, and access wholesale products', async ({ adminPage, browser }) => {
  const uniqueId = randomUUID();
  const dealerEmail = `dealer-e2e-${uniqueId}@autovolt.test`;
  const dealerPassword = randomBytes(24).toString('base64url');
  const dealerPhone = `9${randomInt(0, 1_000_000_000).toString().padStart(9, '0')}`;
  const businessName = `E2E Dealer ${uniqueId.slice(0, 8)}`;

  const baseURL = test.info().project.use.baseURL;
  if (typeof baseURL !== 'string') throw new Error('Playwright baseURL must be configured for dealer registration.');
  const registrationContext = await browser.newContext({ baseURL });
  const page = await registrationContext.newPage();

  try {
  await page.goto('/register');
  await page.getByTestId('register-role-dealer').check();
  await page.getByTestId('register-full-name').fill('AutoVolt E2E Dealer');
  await page.getByTestId('register-email').fill(dealerEmail);
  await page.getByTestId('register-phone').fill(dealerPhone);
  await page.getByTestId('register-password').fill(dealerPassword);
  await page.getByTestId('register-confirm-password').fill(dealerPassword);
  await page.getByTestId('register-business-name').fill(businessName);
  await page.getByTestId('register-business-address').fill('10 E2E Test Road, Pondicherry');
  await page.getByTestId('register-submit').click();

  await expect(page).toHaveURL('/dealer/pending-approval');
  await expect(page.getByTestId('dealer-pending-approval')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dealer approval pending' })).toBeVisible();
  await expect(page.getByTestId('dealer-pending-approval')).toContainText(dealerEmail);

  await adminPage.goto('/admin/dealers');
  const dealerRow = adminPage.locator('[data-testid^="dealer-row-"]').filter({ hasText: dealerEmail });
  await expect(dealerRow).toBeVisible();
  await expect(dealerRow.locator('[data-testid^="dealer-status-"]')).toHaveText('PENDING');
  await dealerRow.getByRole('button', { name: 'Approve' }).click();
  await expect(dealerRow.locator('[data-testid^="dealer-status-"]')).toHaveText('APPROVED');

  await adminPage.getByTestId('admin-logout').click();
  await expect(adminPage).toHaveURL('/login');
  await page.goto('/login');
  await page.getByTestId('login-email').fill(dealerEmail);
  await page.getByTestId('login-password').fill(dealerPassword);
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL('/dealer/dashboard');
  await expect(page.getByRole('heading', { name: 'Dealer dashboard' })).toBeVisible();

  const productsResponsePromise = page.waitForResponse((response) =>
    response.url().includes('/api/products') &&
    response.request().method() === 'GET' &&
    response.ok(),
  );
  await page.goto('/dealer/products');
  const productsResponse = await productsResponsePromise;
  const productsBody = await productsResponse.json() as {
    data: Array<{ id: string; wholesalePrice?: string | number }>;
  };
  await expect(page.getByRole('heading', { name: 'Wholesale products' })).toBeVisible();
  const firstProduct = page.locator('article[data-testid^="dealer-product-"]').first();
  await expect(firstProduct).toBeVisible();
  await expect(firstProduct.getByText('Wholesale price', { exact: true })).toBeVisible();

  const productTestId = await firstProduct.getAttribute('data-testid');
  const productId = productTestId?.replace(/^dealer-product-/, '');
  expect(productId, 'The first displayed dealer product should have a product ID.').toBeTruthy();
  const apiProduct = productsBody.data.find((product) => product.id === productId);
  expect(apiProduct, `Expected API product data for displayed product ${productId}.`).toBeDefined();
  expect(apiProduct?.wholesalePrice, `Expected wholesale pricing for product ${productId}.`).toBeDefined();

  const expectedWholesalePrice = `₹${Number(apiProduct?.wholesalePrice).toLocaleString('en-IN')}`;
  await expect(firstProduct.locator('[data-testid^="dealer-price-"]')).toHaveText(expectedWholesalePrice);
  } finally {
    await registrationContext.close();
  }
});

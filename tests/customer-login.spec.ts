import { expect, test } from './fixtures/authenticatedTest';

const customerEmail = process.env.AUTOVOLT_CUSTOMER_EMAIL;
const customerPassword = process.env.AUTOVOLT_CUSTOMER_PASSWORD;

test('customer login page loads correctly', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Sign in to AutoVolt' })).toBeVisible();
  await expect(page.getByTestId('login-email')).toBeVisible();
  await expect(page.getByTestId('login-password')).toBeVisible();
  await expect(page.getByTestId('login-submit')).toBeVisible();
});

test('invalid credentials display the login error', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(`missing-${Date.now()}@autovolt.test`);
  await page.getByTestId('login-password').fill('IncorrectPassword123!');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('login-error')).toHaveText('Email or password is incorrect.');
});

test('valid customer login redirects to the customer homepage', async ({ page }) => {
  test.skip(
    !customerEmail || !customerPassword,
    'Set AUTOVOLT_CUSTOMER_EMAIL and AUTOVOLT_CUSTOMER_PASSWORD to an active customer account.',
  );

  await page.goto('/login');
  await page.getByTestId('login-email').fill(customerEmail!);
  await page.getByTestId('login-password').fill(customerPassword!);
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL('/');
  await expect(page.getByTestId('header-user-info')).toBeVisible();
});

test('logged-in customer can access the orders page', async ({ customerPage }) => {
  await customerPage.goto('/orders');

  await expect(customerPage).toHaveURL('/orders');
  await expect(customerPage.getByRole('heading', { name: 'My Orders' })).toBeVisible();
  await expect(customerPage.getByTestId('customer-orders-page')).toBeVisible();
});

test('logged-out user is redirected from customer orders to login', async ({ page }) => {
  await page.goto('/orders');

  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('heading', { name: 'Sign in to AutoVolt' })).toBeVisible();
});

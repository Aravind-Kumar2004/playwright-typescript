import { expect, test as base, type Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';

interface AuthenticatedFixtures {
  adminPage: Page;
  customerPage: Page;
}

export const test = base.extend<AuthenticatedFixtures>({
  adminPage: async ({ page }, use) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    test.skip(
      !adminEmail || !adminPassword,
      'Set ADMIN_EMAIL and ADMIN_PASSWORD for an active seeded admin account.',
    );

    const loginPage = new LoginPage(page);
    await loginPage.navigateToLoginPage();
    await loginPage.expectLoginFormVisible();
    await loginPage.fillCredentials(adminEmail!, adminPassword!);
    await loginPage.submitLogin();
    await expect(page).toHaveURL('/admin/dashboard');
    await use(page);
  },

  customerPage: async ({ page }, use) => {
    const customerEmail = process.env.AUTOVOLT_CUSTOMER_EMAIL;
    const customerPassword = process.env.AUTOVOLT_CUSTOMER_PASSWORD;
    test.skip(
      !customerEmail || !customerPassword,
      'Set AUTOVOLT_CUSTOMER_EMAIL and AUTOVOLT_CUSTOMER_PASSWORD to an active customer account.',
    );

    const loginPage = new LoginPage(page);
    await loginPage.navigateToLoginPage();
    await loginPage.expectLoginFormVisible();
    await loginPage.fillCredentials(customerEmail!, customerPassword!);
    await loginPage.submitLogin();
    await expect(page).toHaveURL('/');
    await expect(page.getByTestId('header-user-info')).toBeVisible();
    await use(page);
  },
});

export { expect };

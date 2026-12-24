import { expect, test } from './fixtures/authenticatedTest';

test('should load the AutoVolt homepage', async ({ page }) => {
  const response = await page.goto('/');

  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle('AutoVolt | Power for every journey');
  await expect(
    page.getByRole('heading', { name: 'Power for every journey.' }),
  ).toBeVisible();
});

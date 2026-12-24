import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures/authenticatedTest';

test('Admin Products page loads and displays existing products', async ({ adminPage }) => {
  await adminPage.goto('/admin/products');

  await expect(adminPage.getByRole('heading', { name: 'Products' })).toBeVisible();
  await expect(adminPage.getByTestId('add-product')).toBeVisible();
  await expect(adminPage.locator('[data-testid^="admin-product-row-"]').first()).toBeVisible();
});

test('admin can create, edit, deactivate, and reactivate a product', async ({ adminPage }) => {
  await adminPage.goto('/admin/products');

  const uniqueId = randomUUID();
  const productName = `E2E Battery ${uniqueId}`;
  const productModel = `E2E-${uniqueId}`;
  const initialRetailPrice = 25_000;
  const updatedRetailPrice = 27_500;

  await adminPage.getByTestId('add-product').click();
  await expect(adminPage.getByTestId('admin-product-form')).toBeVisible();
  await adminPage.getByTestId('admin-product-name').fill(productName);
  await adminPage.getByTestId('admin-product-brand').fill('E2EVolt');
  await adminPage.getByTestId('admin-product-model').fill(productModel);
  await adminPage.getByTestId('admin-product-category').selectOption({ label: 'Car Batteries' });
  await adminPage.getByTestId('admin-product-voltage').fill('12');
  await adminPage.getByTestId('admin-product-capacityAh').fill('65');
  await adminPage.getByTestId('admin-product-retailPrice').fill(String(initialRetailPrice));
  await adminPage.getByTestId('admin-product-wholesalePrice').fill('20000');
  await adminPage.getByTestId('admin-product-stock').fill('10');
  await adminPage.getByTestId('admin-product-save').click();

  const productRow = adminPage.locator('[data-testid^="admin-product-row-"]').filter({ hasText: productModel });
  await expect(productRow).toBeVisible();
  await expect(productRow.getByRole('cell').nth(3)).toHaveText(`₹${initialRetailPrice.toLocaleString('en-IN')}`);

  const rowTestId = await productRow.getAttribute('data-testid');
  const productId = rowTestId?.replace(/^admin-product-row-/, '');
  expect(productId, 'The created product row should include its product ID.').toBeTruthy();

  await adminPage.getByTestId(`edit-product-${productId}`).click();
  await expect(adminPage.getByTestId('admin-product-form')).toBeVisible();
  await adminPage.getByTestId('admin-product-retailPrice').fill(String(updatedRetailPrice));
  await adminPage.getByTestId('admin-product-save').click();
  await expect(productRow.getByRole('cell').nth(3)).toHaveText(`₹${updatedRetailPrice.toLocaleString('en-IN')}`);

  await adminPage.getByTestId(`toggle-product-${productId}`).click();
  await expect(productRow.getByText('Inactive', { exact: true })).toBeVisible();

  await adminPage.getByTestId(`toggle-product-${productId}`).click();
  await expect(productRow.getByText('Active', { exact: true })).toBeVisible();
});

import { expect, test } from './fixtures/authenticatedTest';

test('public catalogue can be searched and a product added to the cart', async ({ page }) => {
  await page.goto('/products');

  await expect(page.getByRole('heading', { name: 'Battery catalogue' })).toBeVisible();

  const productCards = page.locator('[data-testid^="product-card-"]');
  await expect(productCards.first()).toBeVisible();

  const firstProduct = productCards.first();
  const productName = await firstProduct.getByRole('heading').innerText();
  await page.getByRole('searchbox', { name: 'Search by product name, brand or model' }).fill(productName);

  const matchingProduct = page.locator('[data-testid^="product-card-"]');
  await expect(matchingProduct).toHaveCount(1);
  await expect(matchingProduct.getByRole('heading', { name: productName })).toBeVisible();

  await matchingProduct.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByTestId('cart-count')).toHaveText('1');

  await page.getByTestId('header-cart-link').click();
  await expect(page.getByRole('heading', { name: 'Shopping cart' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Cart items' }).getByText(productName)).toBeVisible();
});

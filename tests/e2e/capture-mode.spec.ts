import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1200, height: 630 } });

test('frames a project and signals when it is ready', async ({ page }) => {
  // #when
  await page.goto('/capture/?id=kept');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });
  await expect(page.locator('#og-name')).toHaveText('kept');
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
});

test('frames the whole orchard for the home image', async ({ page }) => {
  // #when
  await page.goto('/capture/?id=home');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });
  await expect(page.locator('#og-name')).toHaveText('orchurate');
});

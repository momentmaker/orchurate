import { expect, test } from '@playwright/test';

test('without WebGL the visitor gets the plain list', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'unavailable', { timeout: 15_000 });
  await expect(page.locator('#orchard-track')).toBeHidden();
  await expect(page.locator('#projects')).toBeVisible();
  await expect(page.locator('#canvas-host canvas')).toHaveCount(0);
});

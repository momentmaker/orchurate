import { expect, test } from '@playwright/test';

test('the unlocks stay hidden until the Anomaly is found', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/anomaly/"]')).toBeHidden();
});

test.describe('after finding the Anomaly', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orchurate.anomaly', '2026-12-13T00:00:00.000Z'));
  });

  test('the lore link and golden wallpaper are unlocked', async ({ page }) => {
    // #when
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
    await page.locator('#capture-button').click();

    // #then
    await expect(page.locator('footer a[href="/anomaly/"]')).toBeVisible();
    await expect(page.locator('[data-capture="golden"]')).toBeVisible();
  });
});

test('the lore page is hidden from search', async ({ page }) => {
  await page.goto('/anomaly/');
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  await expect(page.locator('h1')).toContainText('Anomaly');
});

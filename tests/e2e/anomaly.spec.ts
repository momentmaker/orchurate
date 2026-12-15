import { expect, test } from '@playwright/test';

test('the unlocks stay hidden until the Anomaly is found', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('#clearing-card a[href="/anomaly/"]')).toBeHidden();
});

test.describe('after finding the Anomaly', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orchurate.anomaly', '2026-12-13T00:00:00.000Z'));
  });

  test('the lore link and golden wallpaper are unlocked', async ({ page }) => {
    // #given
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

    // #when
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));
    await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing');
    await page.locator('#capture-button').click();

    // #then
    await expect(page.locator('#clearing-card a[href="/anomaly/"]')).toBeVisible();
    await expect(page.locator('[data-capture="golden"]')).toBeVisible();
  });
});

test('the lore page is hidden from search', async ({ page }) => {
  // #when
  await page.goto('/anomaly/');

  // #then
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  await expect(page.locator('h1')).toContainText('Anomaly');
});

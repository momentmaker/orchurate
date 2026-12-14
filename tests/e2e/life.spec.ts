import { expect, test } from '@playwright/test';

test('sap pulses run while the orchard is visible', async ({ page }) => {
  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect
    .poll(async () => Number((await page.locator('body').getAttribute('data-sap')) ?? '0'), { timeout: 15_000 })
    .toBeGreaterThan(0);
});

test('no sap runs with reduced motion', async ({ page }) => {
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await page.waitForTimeout(9_000);

  // #then
  expect(Number((await page.locator('body').getAttribute('data-sap')) ?? '0')).toBe(0);
});

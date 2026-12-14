import { expect, test } from '@playwright/test';

test('the sky reports its phase and renders without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-sky', /^(dawn|day|dusk|night)$/);
  await page.waitForTimeout(4_000);
  expect(errors).toEqual([]);
});

test('the sky is drawn with reduced motion too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await expect(page.locator('body')).toHaveAttribute('data-sky', /^(dawn|day|dusk|night)$/);
});

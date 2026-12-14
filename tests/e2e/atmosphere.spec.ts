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
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await expect(page.locator('body')).toHaveAttribute('data-sky', /^(dawn|day|dusk|night)$/);
});

test('weather holds still across renders at a station with reduced motion', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  const goto = () => page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 3, instant: true } })));
  const canvas = page.locator('#canvas-host canvas');
  await goto();
  await page.waitForTimeout(800);
  const first = await canvas.screenshot();

  // #when
  await goto();
  await page.waitForTimeout(800);
  const second = await canvas.screenshot();

  // #then
  expect(errors).toEqual([]);
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen');
  expect(second.equals(first)).toBe(true);
});

import { expect, test, type Page } from '@playwright/test';

async function startStroll(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', /running|frozen/, { timeout: 30_000 });
  await page.locator('#stroll-toggle').click();
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'true');
}

test('Stroll walks on by itself', async ({ page }) => {
  // #when
  await startStroll(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });
});

test('a wheel turn hands control back', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 200);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a key press hands control back even while the Stroll button has focus', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('pressing another dock button stops it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.locator('#capture-button').click();

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('opening a panel stops it', async ({ page }) => {
  // #given
  await startStroll(page);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id: 'kept' } })));
  await page.waitForTimeout(6_500);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a hidden tab pauses it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(5_500);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Stroll still walks, cutting between stations', async ({ page }) => {
    // #when
    await startStroll(page);

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });
  });
});

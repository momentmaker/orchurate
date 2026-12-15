import { expect, test } from '@playwright/test';

test('a fresh visit grows the orchard in, then the trees stand', async ({ page }) => {
  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-intro', '', { timeout: 15_000 });

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 8_000 });
});

test('a reload in the same session does not grow in again', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 20_000 });

  // #when
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});

test('a link to a station never grows in', async ({ page }) => {
  // #when
  await page.goto('/#clearing');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});

test('any key ends the grow-in at once', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-intro', '', { timeout: 15_000 });

  // #when
  await page.keyboard.press('Shift');

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 1_000 });
});

test('reduced motion never grows in', async ({ page }) => {
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});

test('a fresh visit never shows the grown orchard before it grows in', async ({ page }) => {
  // #given
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __order: string[] }).__order = seen;
    new MutationObserver((records) => {
      for (const r of records) {
        const name = r.attributeName ?? '';
        if ((name === 'data-intro' || name === 'data-draw-calls') && !seen.includes(name) && (r.target as Element).hasAttribute(name)) seen.push(name);
      }
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-intro', 'data-draw-calls'] });
  });

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-intro', '', { timeout: 15_000 });

  // #then
  expect((await page.evaluate(() => (window as unknown as { __order: string[] }).__order))[0]).toBe('data-intro');
});

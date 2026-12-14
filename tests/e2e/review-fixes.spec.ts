import { expect, test } from '@playwright/test';

async function waitForOrchard(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('tapping a tree opens its panel', async ({ page }) => {
    // #given
    await waitForOrchard(page);
    const box = (await page.locator('#canvas-host canvas').boundingBox())!;

    // #when
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.4);

    // #then
    await expect(page.locator('#panel-kept')).toBeVisible();
  });
});

test('arrow keys with a modifier are left to the browser', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  const prevented = await page.evaluate(() => {
    const press = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { cancelable: true, bubbles: true, ...init });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    return { altLeft: press({ key: 'ArrowLeft', altKey: true }), plainRight: press({ key: 'ArrowRight' }) };
  });

  // #then
  expect(prevented).toEqual({ altLeft: false, plainRight: true });
});

test('the seedling tag says GERMINATING', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('#tags .tag[data-project="ehlo"]')).toContainText('GERMINATING');
});

test('"Skip the orchard" is on screen without keyboard focus', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.getByRole('link', { name: 'Skip the orchard' })).toBeInViewport();
});

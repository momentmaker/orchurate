import { expect, test, type Page } from '@playwright/test';

async function ready(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`);
  await expect(page.locator('body')).toHaveAttribute('data-orchard', /running|frozen/, { timeout: 30_000 });
}

for (const size of [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
]) {
  test.describe(`landscape phone ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('the clearing card stays within 40% of the screen height', async ({ page }) => {
      // #given
      await ready(page, '#clearing');
      await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });

      // #when
      const card = (await page.locator('.clearing-card').boundingBox())!;

      // #then
      expect(card.height).toBeLessThanOrEqual(size.height * 0.4 + 1);
    });

    test('the open index does not run under the trail', async ({ page }) => {
      // #given
      await ready(page, '');

      // #when
      const trail = (await page.locator('#trail').boundingBox())!;
      const list = (await page.locator('#project-list').boundingBox())!;

      // #then
      const apart = trail.y + trail.height <= list.y || list.y + list.height <= trail.y || trail.x + trail.width <= list.x || list.x + list.width <= trail.x;
      expect(apart).toBe(true);
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('every trail button is at least 24 by 24', async ({ page }) => {
    // #given
    await ready(page, '');

    // #when
    const boxes = await page.locator('#trail button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));

    // #then
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
  });
});

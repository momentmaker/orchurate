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

test.describe('short landscape phone 568x320', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  test('the open project sheet ends above the dock', async ({ page }) => {
    // #given
    await ready(page, '');
    await page.locator('#dock-projects').click();
    const last = page.locator('#project-list-items li:last-child button[data-go]');

    // #when
    await last.scrollIntoViewIfNeeded();

    // #then
    const dock = (await page.locator('#dock').boundingBox())!;
    const entry = (await last.boundingBox())!;
    expect(entry.y + entry.height).toBeLessThanOrEqual(dock.y);
  });

  test('the last entry of the open project sheet can be tapped', async ({ page }) => {
    // #given
    await ready(page, '');
    await page.locator('#dock-projects').click();
    const last = page.locator('#project-list-items li:last-child button[data-go]');
    await last.scrollIntoViewIfNeeded();

    // #when
    await last.click();

    // #then
    await expect(page.locator('#project-list')).not.toHaveAttribute('data-sheet', 'open');
  });

  test('the dock and the trail do not overlap', async ({ page }) => {
    // #given
    await ready(page, '');

    // #when
    const trail = (await page.locator('#trail').boundingBox())!;
    const dock = (await page.locator('#dock').boundingBox())!;

    // #then
    const apart = trail.y + trail.height <= dock.y || dock.y + dock.height <= trail.y || trail.x + trail.width <= dock.x || dock.x + dock.width <= trail.x;
    expect(apart).toBe(true);
  });
});

for (const size of [
  { width: 800, height: 600 },
  { width: 1000, height: 700 },
]) {
  test.describe(`tablet ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('the expanded index with 40 projects stays above the trail', async ({ page }) => {
      // #given
      await ready(page, '');
      await page.evaluate(() => {
        const items = document.getElementById('project-list-items')!;
        const first = items.firstElementChild!;
        while (items.children.length < 40) items.appendChild(first.cloneNode(true));
      });

      // #when
      const trail = (await page.locator('#trail').boundingBox())!;
      const list = (await page.locator('#project-list').boundingBox())!;

      // #then
      expect(list.y + list.height).toBeLessThanOrEqual(trail.y);
    });
  });
}

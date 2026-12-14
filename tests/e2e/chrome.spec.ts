import { expect, test, type Page } from '@playwright/test';

async function waitForOrchard(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('the opening shows the title, the facts and the walk hint', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('.wordmark')).toBeVisible();
  await expect(page.locator('.lede')).toBeVisible();
  await expect(page.locator('.walk-hint')).toHaveText('scroll to walk in ↓');
  await expect(page.locator('#sky-facts')).toContainText('the sky tonight:');
});

test('walking in shrinks the title and hides the lede', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
  await expect(page.locator('.lede')).toBeHidden();
  await expect(page.locator('.walk-hint')).toBeHidden();
});

test('the plain list and footer step aside while the orchard runs', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('#projects')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();
});

test('the project index collapses to a pill once the walk begins and a name travels to its tree', async ({ page }) => {
  // #given
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForOrchard(page);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.list-toggle')).toHaveText('Projects · 8 ▾');
  await expect(page.locator('#project-list-items')).toBeHidden();

  // #when
  await page.locator('.list-toggle').click();
  await page.locator('button[data-go="pancakemaker"]').click();

  // #then
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 10_000 });
});

test('the clearing card holds what the footer used to say', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('End');

  // #then
  const card = page.locator('#clearing-card');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card.getByRole('heading', { name: 'The clearing' })).toBeVisible();
  await expect(card).toContainText('Grown by momentmaker · source · MIT');
  await expect(card.getByRole('button', { name: '↑ Back to the first tree' })).toBeVisible();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
  test.describe(`on a ${viewport.width}×${viewport.height} phone`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('one dock holds the controls and opens the project sheet', async ({ page }) => {
      // #given
      await waitForOrchard(page);
      const dock = page.locator('#dock');

      // #when
      await page.locator('#dock-projects').click();

      // #then
      await expect(dock).toBeInViewport();
      await expect(page.locator('#project-list-items')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    });

    test('the dock and header leave most of the scene clear', async ({ page }) => {
      // #given
      await waitForOrchard(page);

      // #when
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
      await page.waitForTimeout(600);
      const dock = (await page.locator('#dock').boundingBox())!;
      const header = (await page.locator('.site-header').boundingBox())!;

      // #then
      expect(dock.height + header.height).toBeLessThan(viewport.height * 0.4);
    });
  });
}

test('a grown project panel still shows its facts', async ({ page }) => {
  // #when
  await page.goto('/p/kept/');

  // #then
  await expect(page.locator('#panel-kept dl.facts')).toBeVisible();
});

test.describe('on a tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('the dock and the trail do not overlap', async ({ page }) => {
    // #given
    await waitForOrchard(page);

    // #when
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('body')).toHaveAttribute('data-station', '1');
    await page.waitForTimeout(600);
    const dock = (await page.locator('#dock').boundingBox())!;
    const trail = (await page.locator('#trail').boundingBox())!;

    // #then
    const apart =
      dock.x + dock.width <= trail.x || trail.x + trail.width <= dock.x || dock.y + dock.height <= trail.y || trail.y + trail.height <= dock.y;
    expect(apart).toBe(true);
  });
});

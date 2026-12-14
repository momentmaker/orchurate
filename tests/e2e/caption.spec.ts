import { expect, test, type Page } from '@playwright/test';

async function walkTo(page: Page, station: number): Promise<void> {
  await page.evaluate((s) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } })), station);
  await expect(page.locator('body')).toHaveAttribute('data-station', String(station), { timeout: 10_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
});

test('the opening shows no caption', async ({ page }) => {
  // #then
  await expect(page.locator('#caption')).toBeHidden();
});

test('the nearest tree speaks: name, tagline, real links and last tended', async ({ page }) => {
  // #when
  await walkTo(page, 2);

  // #then
  const caption = page.locator('#caption');
  await expect(caption).toBeVisible();
  await expect(page.locator('#caption-name')).toHaveText('pancakemaker');
  await expect(page.locator('#caption-visit')).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('#caption-gh')).toHaveAttribute('href', /^https:\/\/github\.com\//);
  await expect(page.locator('#caption-tended')).toContainText('last tended');
});

test('More opens the full panel for the captioned tree', async ({ page }) => {
  // #given
  await walkTo(page, 2);

  // #when
  await page.locator('#caption-more').click();

  // #then
  await expect(page.locator('#panel-pancakemaker')).toBeVisible();
});

test('the trail marks the current station and travels on click', async ({ page }) => {
  // #given
  await walkTo(page, 3);
  await expect(page.locator('#trail button[data-station="3"]')).toHaveClass(/on/);
  await expect(page.locator('#trail button[data-station="2"]')).toHaveClass(/passed/);

  // #when
  await page.locator('#trail button[data-station="5"]').click();

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '5', { timeout: 10_000 });
});

test('the announcer names the tree once per station', async ({ page }) => {
  // #when
  await walkTo(page, 2);

  // #then
  await expect(page.locator('#walk-announcer')).toHaveText('pancakemaker');
});

test('a fast flick across many trees does not flicker the caption', async ({ page }) => {
  // #given
  const changes = await page.evaluate(() => {
    const el = document.getElementById('caption-name')!;
    (window as unknown as { __captionChanges: number }).__captionChanges = 0;
    new MutationObserver(() => (window as unknown as { __captionChanges: number }).__captionChanges++).observe(el, { childList: true, characterData: true, subtree: true });
    return 0;
  });

  // #when
  await page.mouse.wheel(0, 6000);
  await page.waitForTimeout(2500);

  // #then
  const seen = await page.evaluate(() => (window as unknown as { __captionChanges: number }).__captionChanges);
  const stations = Number(await page.locator('body').getAttribute('data-station'));
  expect(seen - changes).toBeLessThanOrEqual(stations + 1);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the caption docks above the dock bar and stays on screen', async ({ page }) => {
    // #when
    await walkTo(page, 2);

    // #then
    const caption = (await page.locator('#caption').boundingBox())!;
    const dock = (await page.locator('#dock').boundingBox())!;
    expect(caption.y + caption.height).toBeLessThanOrEqual(dock.y + 1);
    expect(caption.x).toBeGreaterThanOrEqual(0);
  });
});

import { expect, test, type Page } from '@playwright/test';

async function toClearing(page: Page, state: 'running' | 'frozen' = 'running'): Promise<void> {
  await page.goto('/#clearing');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', state, { timeout: 30_000 });
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
}

test('Watch it grow replays the orchard month by month and restores it', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await toClearing(page);

  // #when
  await page.locator('#grow-button').click();

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });
  await expect(page.locator('#grow-status')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/, { timeout: 10_000 });
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 30_000 });
  await expect(page.locator('#grow-status')).toHaveText('');
  expect(errors).toEqual([]);
});

async function slowDetails(page: Page, ms: number): Promise<void> {
  await page.route(/\/data\/(?!overview\.json)[^/]+\.json$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue();
  });
}

test('cancelling while the trees are still loading leaves the orchard as it was', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await slowDetails(page, 2_000);
  await toClearing(page);
  await page.locator('#grow-button').click();
  await expect(page.locator('#grow-status')).toHaveText(/^Gathering the trees/, { timeout: 5_000 });

  // #when
  await page.keyboard.press('Escape');
  await page.waitForTimeout(6_000);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '');
  await expect(page.locator('#grow-status')).toHaveText('');
  expect(errors).toEqual([]);
});

test('any key ends the replay early', async ({ page }) => {
  // #given
  await toClearing(page);
  await page.locator('#grow-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });

  // #when
  await page.keyboard.press('Escape');

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 2_000 });
});

for (const key of ['Shift', 'Tab', 'Control+c']) {
  test(`${key} leaves the replay running, as it leaves Stroll`, async ({ page }) => {
    // #given
    await toClearing(page);
    await page.locator('#grow-button').click();
    await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });

    // #when
    await page.keyboard.press(key);
    await page.waitForTimeout(500);

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-growing', '');
  });
}

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('plays five stills and finishes', async ({ page }) => {
    // #given
    await toClearing(page, 'frozen');

    // #when
    await page.locator('#grow-button').click();

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });
    await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 20_000 });
  });

  test('puts the orchard back exactly as it was when the replay ends', async ({ page }) => {
    // #given
    await toClearing(page, 'frozen');
    const canvas = page.locator('#canvas-host canvas');
    const button = page.locator('#grow-button');
    await button.click();
    await expect(page.locator('#grow-status')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/, { timeout: 15_000 });
    await page.waitForTimeout(300);
    const midReplay = await canvas.screenshot();
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 5_000 });
    await page.waitForTimeout(800);
    const loaded = await canvas.screenshot();

    // #when
    await button.click();
    await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });
    await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 20_000 });
    await page.waitForTimeout(800);
    const finished = await canvas.screenshot();

    // #then
    expect(midReplay.equals(loaded)).toBe(false);
    expect(finished.equals(loaded)).toBe(true);
  });

  test('plants each tree once when the replay is stopped and started during the load', async ({ page }) => {
    // #given
    await slowDetails(page, 1_500);
    await toClearing(page, 'frozen');
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { sprouted: seen });
      window.addEventListener('orchard:sprout', (e) => seen.push((e as CustomEvent<{ index: number }>).detail.index));
    });
    const button = page.locator('#grow-button');

    // #when
    await button.click();
    await expect(page.locator('#grow-status')).toHaveText(/^Gathering the trees/, { timeout: 5_000 });
    await button.click();
    await button.click();
    await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 5_000 });
    await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 30_000 });

    // #then
    const seen = await page.evaluate(() => (window as unknown as { sprouted: number[] }).sprouted);
    expect(seen.length).toBeGreaterThan(0);
    expect(new Set(seen).size).toBe(seen.length);
  });
});

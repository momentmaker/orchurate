import { expect, test, type Page } from '@playwright/test';
import { PHONE_DRAW_CALL_BUDGET, peakDrawCallsAlongWalk } from '../helpers/draw-calls';
import { stationOf } from '../helpers/orchard-data';

async function withBirthdayAndRelease(page: Page): Promise<void> {
  await page.addInitScript(() => sessionStorage.setItem('orchurate:grown-in', '1'));
  await page.route('**/data/overview.json', async (route) => {
    const res = await route.fetch();
    const overview = await res.json();
    const now = new Date();
    const yearAgo = Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate(), 12) / 1000;
    const tree = overview.projects.find((p: { entry: { id: string } }) => p.entry.id === 'pancakemaker');
    tree.firstCommit = { t: yearAgo, m: 'init' };
    tree.releases = [{ name: 'v9', date: new Date(now.getTime() - 3_600_000).toISOString(), url: 'https://example.com' }];
    await route.fulfill({ response: res, json: overview });
  });
}

test('a birthday tree says so in its caption', async ({ page }) => {
  // #given
  await withBirthdayAndRelease(page);
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.evaluate((station) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station, instant: true } })), stationOf('pancakemaker'));

  // #then
  await expect(page.locator('#caption-tended')).toContainText('turns 1 today', { timeout: 10_000 });
});

test('a birthday tree says so in its panel', async ({ page }) => {
  // #given
  await withBirthdayAndRelease(page);
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id: 'pancakemaker' } })));

  // #then
  await expect(page.locator('#panel-pancakemaker .panel-birthday')).toHaveText('turns 1 today');
});

test.describe('on a phone, on a release day', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget with halos, sparks and a shooting star', async ({ page }) => {
    // #given
    test.setTimeout(150_000);
    await withBirthdayAndRelease(page);
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

    // #when
    const peaks = await peakDrawCallsAlongWalk(page);
    console.log(`release-day phone peak draw calls: ${[...peaks].map(([s, n]) => `${s}:${n}`).join(' ')}`);

    // #then
    expect(Math.max(...peaks.values())).toBeLessThanOrEqual(PHONE_DRAW_CALL_BUDGET);
  });
});

test('share captures stay free of the delights', async ({ page }) => {
  // #given
  await withBirthdayAndRelease(page);

  // #when
  await page.goto('/capture/?id=kept');
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });

  // #then
  expect(await page.evaluate(() => [document.body.dataset.delights ?? 'none', document.body.hasAttribute('data-intro')])).toEqual(['none', false]);
});

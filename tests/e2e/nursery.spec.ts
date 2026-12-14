import { expect, test, type Page } from '@playwright/test';
import { peakDrawCallsAlongWalk, PHONE_DRAW_CALL_BUDGET } from '../helpers/draw-calls';

const SEED_COUNT = 60;

const fixtureSeeds = Array.from({ length: SEED_COUNT }, (_, i) => ({
  author: `visitor${i}`,
  text: `a seed planted by visitor number ${i} with a few words`,
  createdAt: new Date(Date.UTC(2026, 10, 1 + (i % 28))).toISOString(),
  golden: i % 10 === 0,
}));

async function serveSeeds(page: Page): Promise<void> {
  await page.route('**/data/overview.json', async (route) => {
    const response = await route.fetch();
    const overview = (await response.json()) as { guestbook: unknown[] };
    overview.guestbook = fixtureSeeds;
    await route.fulfill({ response, json: overview });
  });
}

test.describe('a phone held sideways with a full seed bed', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget at every tree and in the clearing once each settles', async ({ page }) => {
    // #given
    test.setTimeout(150_000);
    await serveSeeds(page);
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

    // #when
    const peaks = await peakDrawCallsAlongWalk(page);
    console.log(`phone peak draw calls with ${SEED_COUNT} seeds: ${[...peaks].map(([s, n]) => `${s}:${n}`).join(' ')}`);

    // #then
    expect(Math.max(...peaks.values())).toBeLessThanOrEqual(PHONE_DRAW_CALL_BUDGET);
  });
});

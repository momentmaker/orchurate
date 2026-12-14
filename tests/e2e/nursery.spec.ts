import { expect, test, type Page } from '@playwright/test';

const SEED_COUNT = 60;
const DRAW_CALL_BUDGET = 40;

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

  test('stays within the draw-call budget at a tree and in the clearing', async ({ page }) => {
    // #given
    await serveSeeds(page);
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
    const callsAt = async (station: number): Promise<number> => {
      await page.evaluate((s) => {
        document.body.removeAttribute('data-draw-calls');
        window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } }));
      }, station);
      await expect(page.locator('body')).toHaveAttribute('data-draw-calls', /^\d+$/, { timeout: 10_000 });
      return Number(await page.locator('body').getAttribute('data-draw-calls'));
    };

    // #when
    const atTree = await callsAt(1);
    const atClearing = await callsAt(99);
    console.log(`phone draw calls with ${SEED_COUNT} seeds: tree ${atTree}, clearing ${atClearing}`);

    // #then
    expect(atTree).toBeGreaterThan(0);
    expect(atTree).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
    expect(atClearing).toBeGreaterThan(0);
    expect(atClearing).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
  });
});

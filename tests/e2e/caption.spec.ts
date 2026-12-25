import { expect, test, type Page } from '@playwright/test';
import { treeAt } from '../helpers/orchard-data';

const FIRST = treeAt(1);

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
  await walkTo(page, 1);

  // #then
  const caption = page.locator('#caption');
  await expect(caption).toBeVisible();
  await expect(page.locator('#caption-name')).toHaveText(FIRST);
  await expect(page.locator('#caption-visit')).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('#caption-gh')).toHaveAttribute('href', /^https:\/\/github\.com\//);
  await expect(page.locator('#caption-tended')).toContainText('last tended');
});

test('More opens the full panel for the captioned tree', async ({ page }) => {
  // #given
  await walkTo(page, 1);

  // #when
  await page.locator('#caption-more').click();

  // #then
  await expect(page.locator(`#panel-${FIRST}`)).toBeVisible();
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

test('the announcer is a polite live region that names each tree once per station change', async ({ page }) => {
  // #given
  await expect(page.locator('#walk-announcer')).toHaveAttribute('aria-live', 'polite');
  await page.evaluate(() => {
    const w = window as unknown as { __announcements: string[] };
    w.__announcements = [];
    const el = document.getElementById('walk-announcer')!;
    new MutationObserver(() => w.__announcements.push(el.textContent ?? '')).observe(el, { childList: true, characterData: true, subtree: true });
  });
  const announced = (): Promise<string[]> => page.evaluate(() => (window as unknown as { __announcements: string[] }).__announcements);

  // #when
  await walkTo(page, 1);
  await walkTo(page, 1);
  await walkTo(page, 2);

  // #then
  await expect(page.locator('#walk-announcer')).not.toHaveText(FIRST);
  const heard = await announced();
  expect(heard).toHaveLength(2);
  expect(heard[0]).toBe(FIRST);
  expect(heard[1]).not.toBe(heard[0]);
});

test('a hidden caption link carries no href at any tree', async ({ page }) => {
  // #given
  const stations = await page.locator('#trail button[data-station]').count();

  // #when
  const stale: string[] = [];
  for (let station = 1; station < stations; station++) {
    await walkTo(page, station);
    const found = await page.evaluate(() =>
      ['caption-visit', 'caption-gh'].filter((id) => {
        const link = document.getElementById(id)!;
        return link.hidden && link.hasAttribute('href');
      }),
    );
    stale.push(...found);
  }

  // #then
  expect(stale).toEqual([]);
});

test('the caption is never visible before its first placement', async ({ page }) => {
  // #given
  await page.evaluate(() => {
    const w = window as unknown as { __unplacedFrames: number };
    w.__unplacedFrames = 0;
    const card = document.getElementById('caption')!;
    const tick = (): void => {
      if (!card.hidden && getComputedStyle(card).visibility === 'visible' && card.style.transform === '') w.__unplacedFrames++;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // #when
  await walkTo(page, 1);
  await page.waitForTimeout(500);

  // #then
  await expect(page.locator('#caption')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __unplacedFrames: number }).__unplacedFrames)).toBe(0);
});

test('a fast flick across many trees rewrites the caption at most once per station', async ({ page }) => {
  // #given
  await page.evaluate(() => {
    const w = window as unknown as { __captionChanges: number };
    w.__captionChanges = 0;
    new MutationObserver(() => w.__captionChanges++).observe(document.getElementById('caption-name')!, { childList: true, characterData: true, subtree: true });
  });

  // #when
  await page.mouse.move(700, 450);
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, 3000);
    await page.waitForTimeout(150);
  }
  await expect.poll(async () => Number(await page.locator('body').getAttribute('data-station')), { timeout: 15_000 }).toBeGreaterThan(1);

  // #then
  const seen = await page.evaluate(() => (window as unknown as { __captionChanges: number }).__captionChanges);
  const stations = Number(await page.locator('body').getAttribute('data-station'));
  expect(seen).toBeLessThanOrEqual(stations);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the caption docks above the dock bar and stays on screen', async ({ page }) => {
    // #when
    await walkTo(page, 1);

    // #then
    const caption = (await page.locator('#caption').boundingBox())!;
    const dock = (await page.locator('#dock').boundingBox())!;
    expect(caption.y + caption.height).toBeLessThanOrEqual(dock.y + 1);
    expect(caption.x).toBeGreaterThanOrEqual(0);
  });
});

test('the caption cross-fades its opacity when it changes from one tree to another', async ({ page }) => {
  // #given
  await walkTo(page, 1);
  await page.evaluate(() => {
    const w = window as unknown as { __fade: { mid: string; end: string } | null };
    w.__fade = null;
    const card = document.getElementById('caption')!;
    new MutationObserver(() => {
      if (w.__fade || !card.classList.contains('caption-fade')) return;
      const animation = card.getAnimations().find((a) => (a as CSSAnimation).animationName === 'caption-dip');
      if (!animation) return;
      animation.pause();
      animation.currentTime = 100;
      const mid = getComputedStyle(card).opacity;
      animation.finish();
      w.__fade = { mid, end: getComputedStyle(card).opacity };
    }).observe(card, { attributes: true, attributeFilter: ['class'] });
  });

  // #when
  await walkTo(page, 3);

  // #then
  await expect.poll(() => page.evaluate(() => (window as unknown as { __fade: unknown }).__fade)).not.toBeNull();
  const fade = await page.evaluate(() => (window as unknown as { __fade: { mid: string; end: string } }).__fade);
  expect(Number(fade.mid)).toBeGreaterThan(0.2);
  expect(Number(fade.mid)).toBeLessThan(1);
  expect(fade.end).toBe('1');
});

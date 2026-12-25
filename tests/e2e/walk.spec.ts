import { expect, test, type Page } from '@playwright/test';
import { peakDrawCallsAlongWalk, PHONE_DRAW_CALL_BUDGET } from '../helpers/draw-calls';
import { treeAt } from '../helpers/orchard-data';

async function waitForOrchard(page: Page, state: 'running' | 'frozen' = 'running'): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', state, { timeout: 30_000 });
}

test('the walk starts at the opening', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'opening');
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

test('the right arrow steps to the first tree', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
});

test('End jumps to the clearing', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('End');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 20_000 });
});

test('Home jumps back to the opening', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing');

  // #when
  await page.keyboard.press('Home');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'opening', { timeout: 20_000 });
});

test('two quick arrow presses advance two stations', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 20_000 });
});

const walkFraction = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const track = document.getElementById('orchard-track')!;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const travel = track.offsetHeight - window.innerHeight;
    const count = document.querySelectorAll('#trail button[data-station]').length + 1;
    return ((window.scrollY - top) / travel) * (count - 1);
  });

test('scrolling away during a key walk cancels it, and the next key steps from the held station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // #when
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(1_000);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 20_000 });
  await page.waitForTimeout(1_500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
});

test('a scroll left between two trees drifts to the nearer one', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  const stationOneY = await page.evaluate(() => window.scrollY);
  const stationTwoY = await page.evaluate(() => {
    const track = document.getElementById('orchard-track')!;
    const count = document.querySelectorAll('#trail button[data-station]').length + 1;
    const top = track.getBoundingClientRect().top + window.scrollY;
    return top + (2 / (count - 1)) * (track.offsetHeight - window.innerHeight);
  });

  // #when
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(stationOneY + (stationTwoY - stationOneY) * 0.3));

  // #then
  await expect.poll(() => walkFraction(page), { timeout: 15_000 }).toBeCloseTo(1, 1);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
});

test('a burst of mouse-wheel notches comes to rest at a station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.mouse.move(400, 300);

  // #when
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(120);
  }

  // #then
  await expect
    .poll(async () => {
      const f = await walkFraction(page);
      const station = await page.evaluate(() => document.body.dataset.station);
      const settled = Math.abs(f - Math.round(f)) < 0.02;
      return settled && station === String(Math.round(f)) ? 'arrived' : `scroll at ${f.toFixed(3)}, camera at station ${station}`;
    }, { timeout: 15_000 })
    .toBe('arrived');
});

test('resizing the window at a tree keeps the visitor at that tree', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 3, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '3');

  // #when
  await page.setViewportSize({ width: 700, height: 1000 });
  await page.waitForTimeout(2_000);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '3');
});

test('resizing the window during a walk still brings the visitor to the tree they were heading for', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 4 } })));
  await page.waitForTimeout(600);

  // #when
  await page.setViewportSize({ width: 700, height: 1000 });

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '4', { timeout: 20_000 });
  await page.waitForTimeout(1_500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '4');
});

test('an interrupting key stops a running walk', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.keyboard.press('End');
  await page.waitForTimeout(800);

  // #when
  await page.keyboard.press('Escape');
  await expect
    .poll(async () => {
      const before = await page.evaluate(() => window.scrollY);
      await page.waitForTimeout(300);
      return (await page.evaluate(() => window.scrollY)) - before;
    }, { timeout: 20_000 })
    .toBe(0);

  // #then
  const restedAt = await page.evaluate(() => window.scrollY);
  const clearingY = await page.evaluate(() => {
    const track = document.getElementById('orchard-track')!;
    return track.getBoundingClientRect().top + window.scrollY + track.offsetHeight - window.innerHeight;
  });
  expect(restedAt).toBeLessThan(clearingY - 100);
});

test('a station event announces the nearest tree', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  const seen = page.evaluate(
    () => new Promise<string | null>((resolve) => window.addEventListener('orchard:station', (e) => resolve((e as CustomEvent<{ id: string | null }>).detail.id), { once: true })),
  );

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  expect(await seen).toBe(treeAt(1));
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget at every tree and in the clearing once each settles', async ({ page }) => {
    // #given
    test.setTimeout(150_000);
    await waitForOrchard(page);

    // #when
    const peaks = await peakDrawCallsAlongWalk(page);
    console.log(`phone peak draw calls: ${[...peaks].map(([s, n]) => `${s}:${n}`).join(' ')}`);

    // #then
    expect(Math.max(...peaks.values())).toBeLessThanOrEqual(PHONE_DRAW_CALL_BUDGET);
  });
});

const peakBob = (page: Page, ms: number): Promise<number> =>
  page.evaluate(
    (span) =>
      new Promise<number>((resolve) => {
        let best = 0;
        const started = performance.now();
        const watch = (): void => {
          best = Math.max(best, Number(document.body.dataset.bob ?? 0));
          if (performance.now() - started < span) requestAnimationFrame(watch);
          else resolve(best);
        };
        requestAnimationFrame(watch);
      }),
    ms,
  );

test('Stroll walks with footsteps between trees, which stop at rest', async ({ page }) => {
  // #given
  test.setTimeout(90_000);
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');

  // #when
  await page.locator('#stroll-toggle').click();
  const peak = await peakBob(page, 16_000);

  // #then
  expect(peak).toBeGreaterThan(0.1);
  await page.locator('#stroll-toggle').click();
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset.bob ?? 0)), { timeout: 20_000 }).toBe(0);
});

test('an arrow key glides to the next tree without footsteps', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');

  // #when
  await page.keyboard.press('ArrowRight');
  const peak = await peakBob(page, 3_000);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '2');
  expect(peak).toBe(0);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('footsteps never bob', async ({ page }) => {
    // #given
    await waitForOrchard(page, 'frozen');

    // #when
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(2_000);

    // #then
    expect(await page.evaluate(() => document.body.dataset.bob ?? '0')).toBe('0');
  });

  test('moves between stations without animating', async ({ page }) => {
    // #given
    await waitForOrchard(page, 'frozen');

    // #when
    await page.keyboard.press('ArrowRight');

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  });

  test('refreshes the draw-call count after every cut', async ({ page }) => {
    // #given
    await waitForOrchard(page, 'frozen');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('body')).toHaveAttribute('data-station', '1');

    // #when
    await page.evaluate(() => document.body.removeAttribute('data-draw-calls'));
    await page.keyboard.press('ArrowRight');

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '2');
    await expect(page.locator('body')).toHaveAttribute('data-draw-calls', /^[1-9]\d*$/, { timeout: 3_000 });
  });
});

test('arrow keys typed into an editable element do not walk', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'injected-input';
    input.style.cssText = 'position:fixed;top:0;left:0;z-index:99';
    document.body.appendChild(input);
  });
  await page.locator('#injected-input').focus();

  // #when
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

import { expect, test } from '@playwright/test';

async function waitForOrchard(page: import('@playwright/test').Page, state: 'running' | 'frozen' = 'running'): Promise<void> {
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
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
});

test('Home jumps back to the opening', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.keyboard.press('End');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });

  // #when
  await page.keyboard.press('Home');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'opening', { timeout: 10_000 });
});

test('two quick arrow presses advance two stations', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 10_000 });
});

test('scrolling back before a key press lands does not skip a station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.keyboard.press('ArrowRight');

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // #when
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, -3000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 }).toBe(0);
  await page.waitForTimeout(500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 10_000 });
});

test('a key press after scrolling away from the pending target ignores that target', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');

  // #when
  await page.evaluate(async () => {
    window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2 } }));
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '2');
});

test('a key press after the scroll stalls short of the pending target steps from the held station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  const goto = (station: number): Promise<void> =>
    page.evaluate((s) => {
      window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } }));
    }, station);
  await goto(1);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  const stationOneY = await page.evaluate(() => window.scrollY);
  await goto(0);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');

  // #when
  await page.evaluate((y) => {
    window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1 } }));
    window.scrollTo({ top: Math.round(y * 0.45), behavior: 'instant' });
  }, stationOneY);
  await page.waitForTimeout(1500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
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
  expect(await seen).toBe('compound-engineering-plugin');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget at a tree and in the clearing', async ({ page }) => {
    // #given
    await waitForOrchard(page);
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

    // #then
    expect(atTree).toBeGreaterThan(0);
    expect(atTree).toBeLessThanOrEqual(40);
    expect(atClearing).toBeGreaterThan(0);
    expect(atClearing).toBeLessThanOrEqual(40);
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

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

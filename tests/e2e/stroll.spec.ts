import { expect, test, type Page } from '@playwright/test';

async function startStroll(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', /running|frozen/, { timeout: 30_000 });
  await page.locator('#stroll-toggle').click();
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'true');
}

test('Stroll walks on by itself', async ({ page }) => {
  // #when
  await startStroll(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 15_000 });
});

test('Stroll walks to the first tree at strolling pace and lingers there', async ({ page }) => {
  // #given
  await startStroll(page);
  const started = Date.now();

  // #when
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 15_000 });
  const reached = Date.now() - started;
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 20_000 });
  const walkedOn = Date.now() - started;

  // #then
  expect(reached).toBeGreaterThan(4_000 + 2_000);
  expect(walkedOn - reached).toBeGreaterThan(6_000 + 3_500 - 1_500);
});

test('a wheel turn hands control back', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 200);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a key press hands control back even while the Stroll button has focus', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('Shift and Meta+Tab leave it running', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.keyboard.press('Shift');
  await page.keyboard.press('Meta+Tab');

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'true');
});

test('pressing another dock button stops it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.locator('#capture-button').click();

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('opening a panel stops it', async ({ page }) => {
  // #given
  await startStroll(page);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 15_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id: 'kept' } })));
  await page.waitForTimeout(6_500);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a hidden tab pauses it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(5_500);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Stroll still walks, cutting between stations', async ({ page }) => {
    // #given
    await page.addInitScript(() => {
      const w = window as unknown as { __scrollBehaviors: string[] };
      w.__scrollBehaviors = [];
      const original = window.scrollTo.bind(window);
      window.scrollTo = ((arg?: ScrollToOptions | number) => {
        if (typeof arg === 'object') w.__scrollBehaviors.push(String(arg.behavior));
        return original(arg as ScrollToOptions);
      }) as typeof window.scrollTo;
    });

    // #when
    await startStroll(page);

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 15_000 });
    const behaviors = await page.evaluate(() => (window as unknown as { __scrollBehaviors: string[] }).__scrollBehaviors);
    expect(behaviors.length).toBeGreaterThan(0);
    expect(behaviors.every((b) => b === 'instant')).toBe(true);
  });
});

test('starting Stroll ends a running Watch it grow', async ({ page }) => {
  // #given
  await page.goto('/#clearing');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 30_000 });
  await page.locator('#grow-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 20_000 });

  // #when
  await page.locator('#stroll-toggle').click();

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 2_000 });
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'true');
});

test('starting Watch it grow ends a running Stroll', async ({ page }) => {
  // #given
  await startStroll(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 20_000 });

  // #when
  await page.locator('#grow-button').click();

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false', { timeout: 2_000 });
});

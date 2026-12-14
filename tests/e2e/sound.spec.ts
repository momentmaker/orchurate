import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __audioContexts: number; AudioContext: typeof AudioContext };
    w.__audioContexts = 0;
    const Original = window.AudioContext;
    w.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.__audioContexts += 1;
      }
    } as typeof AudioContext;
  });
});

const contexts = (page: Page) => page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts);

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('no audio starts until the visitor turns sound on', async ({ page }) => {
  // #given
  await open(page);
  expect(await contexts(page)).toBe(0);

  // #when
  await page.locator('#sound-toggle').click();

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => contexts(page)).toBe(1);
});

test('a returning visitor keeps the choice but waits for a gesture', async ({ page }) => {
  // #given
  await open(page);
  await page.locator('#sound-toggle').click();

  // #when
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await contexts(page)).toBe(0);
});

test('a returning visitor gets audio on the first gesture', async ({ page }) => {
  // #given
  await open(page);
  await page.locator('#sound-toggle').click();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');

  // #when
  await page.keyboard.press('Shift');

  // #then
  await expect.poll(() => contexts(page)).toBe(1);
});

test('the voice mix is silent while sound is off', async ({ page }) => {
  // #given
  await open(page);
  await page.evaluate(() => {
    (window as unknown as { __mixes: number }).__mixes = 0;
    window.addEventListener('orchard:voices', () => { (window as unknown as { __mixes: number }).__mixes += 1; });
  });

  // #when
  await page.waitForTimeout(1_000);

  // #then
  expect(await page.evaluate(() => (window as unknown as { __mixes: number }).__mixes)).toBe(0);
});

test('the nearest tree gets the loudest voice and the clearing plays them all', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.locator('#sound-toggle').click();
  const nextMix = () =>
    page.evaluate(
      () => new Promise<Array<{ index: number; level: number }>>((resolve) =>
        window.addEventListener('orchard:voices', (e) => resolve((e as CustomEvent<{ levels: Array<{ index: number; level: number }> }>).detail.levels), { once: true })),
    );

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2, instant: true } })));
  await page.waitForTimeout(600);
  const atTree = await nextMix();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));
  await page.waitForTimeout(600);
  const atClearing = await nextMix();

  // #then
  expect(atTree.length).toBeLessThanOrEqual(2);
  expect(Math.max(...atTree.map((v) => v.level))).toBeGreaterThan(0.9);
  expect(atClearing.length).toBeGreaterThan(2);
});

test('turning sound on at a tree builds its voice without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2, instant: true } })));

  const voicing = page.evaluate(
    () => new Promise<number>((resolve) =>
      window.addEventListener('orchard:voices', (e) => resolve((e as CustomEvent<{ levels: unknown[] }>).detail.levels.length), { once: true })),
  );

  // #when
  await page.locator('#sound-toggle').click();
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await voicing).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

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
  await page.keyboard.press('Shift');
  await expect.poll(() => contexts(page)).toBe(1);
});

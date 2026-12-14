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
});

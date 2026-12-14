import { expect, test } from '@playwright/test';
import { GUESTBOOK, guestbookEnabled } from '../../src/config/guestbook';

const enabled = guestbookEnabled(GUESTBOOK);

test('with the guestbook switched off, nothing asks visitors to plant', async ({ page }) => {
  test.skip(enabled, 'the guestbook is configured');
  await page.goto('/');
  await expect(page.locator('[data-plant]')).toHaveCount(0);
  await expect(page.locator('#guestbook-panel')).toHaveCount(0);
});

test.describe('when the guestbook is configured', () => {
  test.skip(!enabled, 'not configured yet — Task 16 fills src/config/guestbook.ts');

  test('giscus loads only when the guestbook opens', async ({ page }) => {
    // #given
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('giscus.app')) requests.push(r.url());
    });
    await page.goto('/');
    await page.waitForTimeout(1_500);
    expect(requests).toEqual([]);

    // #when
    await page.locator('#guestbook [data-plant]').click();

    // #then
    await expect(page.locator('#guestbook-panel')).toBeVisible();
    await expect.poll(() => requests.length).toBeGreaterThan(0);
  });

  test('the GitHub link remains when giscus is blocked', async ({ page }) => {
    await page.route('**/giscus.app/**', (route) => route.abort());
    await page.goto('/');
    await page.locator('#guestbook [data-plant]').click();
    await expect(page.locator('#guestbook-panel a[href*="/discussions/"]')).toBeVisible();
  });
});

import { expect, test } from '@playwright/test';

async function waitForOrchard(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('tapping a tree opens its panel', async ({ page }) => {
    // #given
    await waitForOrchard(page);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:focus', { detail: { id: 'kept', instant: true } })));
    await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
    await page.waitForTimeout(500);
    const box = (await page.locator('#canvas-host canvas').boundingBox())!;

    // #when
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.4);

    // #then
    await expect(page.locator('#panel-kept')).toBeVisible();
  });
});

test('arrow keys with a modifier are left to the browser', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  const prevented = await page.evaluate(() => {
    const press = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { cancelable: true, bubbles: true, ...init });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    return { altLeft: press({ key: 'ArrowLeft', altKey: true }), plainRight: press({ key: 'ArrowRight' }) };
  });

  // #then
  expect(prevented).toEqual({ altLeft: false, plainRight: true });
});

test('the seedling tag says GERMINATING', async ({ page }) => {
  // #given
  await page.route('**/data/overview.json', async (route) => {
    const response = await route.fetch();
    const overview = (await response.json()) as { projects: Array<{ entry: { id: string; url?: string; repo?: string }; status: string }> };
    const ehlo = overview.projects.find((p) => p.entry.id === 'ehlo')!;
    delete ehlo.entry.url;
    delete ehlo.entry.repo;
    ehlo.status = 'seedling';
    await route.fulfill({ response, json: overview });
  });

  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('#tags .tag[data-project="ehlo"]')).toContainText('GERMINATING');
});

test('"Skip the orchard" takes no space on screen until it has keyboard focus', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  expect((await page.getByRole('link', { name: 'Skip the orchard' }).boundingBox())!.width).toBeLessThanOrEqual(1);
});

test('"Skip the orchard" shows when a keyboard user reaches it', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  const skip = page.getByRole('link', { name: 'Skip the orchard' });

  // #when
  await skip.focus();

  // #then
  expect((await skip.boundingBox())!.width).toBeGreaterThan(20);
});

test('a shared /p/ page scrolls the orchard to that project', async ({ page }) => {
  // #when
  await page.goto('/p/pilgrim-landing/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('a long unbroken guestbook comment does not widen the page', async ({ page }) => {
    // #given
    await page.goto('/');
    await page.evaluate(() => {
      const long = 'x'.repeat(140);
      const section = document.createElement('section');
      section.className = 'guestbook-list';
      section.innerHTML = `<ul><li><span class="author">@someone</span> ${long}</li></ul>`;
      document.getElementById('projects')!.appendChild(section);
      const tag = document.createElement('div');
      tag.className = 'tag seed-tag';
      tag.textContent = `@someone: ${long}`;
      document.getElementById('tags')!.appendChild(tag);
    });

    // #then
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(await page.locator('.seed-tag').evaluate((el) => getComputedStyle(el).overflowWrap)).toBe('anywhere');
  });
});

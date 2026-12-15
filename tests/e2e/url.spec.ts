import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
const stationOf = (id: string): number => walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];
const firstId = overview.projects[walk.projectAt[1]!].entry.id;
const secondId = overview.projects[walk.projectAt[2]!].entry.id;

async function running(page: import('@playwright/test').Page): Promise<void> {
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('walking writes the current tree into the URL without adding history', async ({ page }) => {
  // #given
  await page.goto('/');
  await running(page);
  const before = await page.evaluate(() => history.length);

  // #when
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`/#${firstId}$`), { timeout: 5_000 });
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page).toHaveURL(new RegExp(`/#${secondId}$`), { timeout: 5_000 });
  expect(await page.evaluate(() => history.length)).toBe(before);
});

test('the clearing writes /#clearing', async ({ page }) => {
  // #given
  await page.goto('/');
  await running(page);

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));

  // #then
  await expect(page).toHaveURL(/\/#clearing$/, { timeout: 10_000 });
});

test('the opening writes /', async ({ page }) => {
  // #given
  await page.goto('/#clearing');
  await running(page);
  await expect(page).toHaveURL(/\/#clearing$/, { timeout: 10_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 0, instant: true } })));

  // #then
  await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
});

test('a shared /#id lands at that tree with no panel', async ({ page }) => {
  // #when
  await page.goto('/#kept');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf('kept')), { timeout: 10_000 });
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#caption-name')).toHaveText('kept');
});

test('a shared /#clearing lands in the clearing', async ({ page }) => {
  // #when
  await page.goto('/#clearing');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
});

test('a project page lands at its tree with its panel open', async ({ page }) => {
  // #when
  await page.goto('/p/pilgrim-landing/');
  await running(page);

  // #then
  await expect(page.locator('#panel-pilgrim-landing')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf('pilgrim-landing')), { timeout: 10_000 });
});

test('an unknown hash lands at the opening without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/#nope');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0', { timeout: 10_000 });
  await expect(page).toHaveURL(/\/$/, { timeout: 2_000 });
  expect(errors).toEqual([]);
});

test('a junk hash loaded fresh lands at the opening without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/#%%%junk');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0', { timeout: 10_000 });
  await expect(page).toHaveURL(/\/$/, { timeout: 2_000 });
  expect(errors).toEqual([]);
});

test('an unknown hash typed at the opening is cleaned from the address bar', async ({ page }) => {
  // #given
  await page.goto('/?utm_source=test');
  await running(page);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0', { timeout: 10_000 });

  // #when
  await page.evaluate(() => {
    window.location.hash = 'nope';
  });

  // #then
  await expect(page).toHaveURL(/\/\?utm_source=test$/, { timeout: 2_000 });
});

test('walking keeps the query string in the URL', async ({ page }) => {
  // #given
  await page.goto('/?utm_source=test');
  await running(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page).toHaveURL(new RegExp(`/\\?utm_source=test#${firstId}$`), { timeout: 5_000 });
});

test.describe('without WebGL', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
  });

  test('a shared /#id still opens that panel', async ({ page }) => {
    // #when
    await page.goto('/#kept');

    // #then
    await expect(page.locator('#panel-kept')).toBeVisible();
  });
});

test('closing a panel keeps the URL on the tree the walk is at', async ({ page }) => {
  // #given
  await page.goto('/');
  await running(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 10_000 });
  const id = overview.projects[walk.projectAt[2]!].entry.id;
  await expect(page).toHaveURL(new RegExp(`/#${id}$`), { timeout: 5_000 });
  await page.locator('#caption-more').click();
  await expect(page.locator('dialog[open]')).toHaveCount(1);

  // #when
  await page.keyboard.press('Escape');

  // #then
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(new RegExp(`/#${id}$`), { timeout: 2_000 });
});

test('an old in-page anchor lands at the opening and the URL is cleaned', async ({ page }) => {
  // #when
  await page.goto('/#guestbook');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0', { timeout: 10_000 });
  await expect(page).toHaveURL(/\/$/, { timeout: 2_000 });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

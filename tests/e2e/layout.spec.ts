import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
const stationOf = (id: string): number => walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];
const SHEET_STATIONS = [
  { name: 'the opening', station: 0 },
  { name: 'a tree', station: 3 },
  { name: 'the clearing', station: walk.stationCount - 1 },
];

async function ready(page: Page, hash: string): Promise<void> {
  await page.goto(`/${hash}`);
  await expect(page.locator('body')).toHaveAttribute('data-orchard', /running|frozen/, { timeout: 30_000 });
}

async function standAt(page: Page, station: number): Promise<void> {
  await ready(page, '');
  await page.evaluate((s) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } })), station);
  await expect(page.locator('body')).toHaveAttribute('data-station', String(station), { timeout: 10_000 });
}

for (const size of [
  { width: 568, height: 320 },
  { width: 390, height: 844 },
]) {
  test.describe(`open project sheet on a ${size.width}x${size.height} phone`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });

    for (const { name, station } of SHEET_STATIONS) {
      test(`a tap on the last entry at ${name} walks to that entry's tree`, async ({ page }) => {
        // #given
        await standAt(page, station);
        await page.locator('#dock-projects').click();
        const last = page.locator('#project-list-items li:last-child button[data-go]');
        const target = stationOf((await last.getAttribute('data-go'))!);
        await last.scrollIntoViewIfNeeded();

        // #when
        await last.click({ timeout: 5_000 });

        // #then
        await expect(page.locator('body')).toHaveAttribute('data-station', String(target), { timeout: 10_000 });
      });

      test(`a tap on the last entry at ${name} opens no other panel`, async ({ page }) => {
        // #given
        await standAt(page, station);
        await page.locator('#dock-projects').click();
        const last = page.locator('#project-list-items li:last-child button[data-go]');
        await last.scrollIntoViewIfNeeded();

        // #when
        await last.click({ timeout: 5_000 });

        // #then
        await expect(page.locator('dialog[open]')).toHaveCount(0);
      });
    }
  });
}

for (const size of [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
]) {
  test.describe(`landscape phone ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('the clearing card stays within 40% of the screen height', async ({ page }) => {
      // #given
      await ready(page, '#clearing');
      await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });

      // #when
      const card = (await page.locator('.clearing-card').boundingBox())!;

      // #then
      expect(card.height).toBeLessThanOrEqual(size.height * 0.4 + 1);
    });

    test('the open index does not run under the trail', async ({ page }) => {
      // #given
      await ready(page, '');

      // #when
      const trail = (await page.locator('#trail').boundingBox())!;
      const list = (await page.locator('#project-list').boundingBox())!;

      // #then
      const apart = trail.y + trail.height <= list.y || list.y + list.height <= trail.y || trail.x + trail.width <= list.x || list.x + list.width <= trail.x;
      expect(apart).toBe(true);
    });
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('every trail button is at least 24 by 24', async ({ page }) => {
    // #given
    await ready(page, '');

    // #when
    const boxes = await page.locator('#trail button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));

    // #then
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
    }
  });
});

test.describe('short landscape phone 568x320', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  test('the open project sheet ends above the dock', async ({ page }) => {
    // #given
    await ready(page, '');
    await page.locator('#dock-projects').click();
    const last = page.locator('#project-list-items li:last-child button[data-go]');

    // #when
    await last.scrollIntoViewIfNeeded();

    // #then
    const dock = (await page.locator('#dock').boundingBox())!;
    const entry = (await last.boundingBox())!;
    expect(entry.y + entry.height).toBeLessThanOrEqual(dock.y);
  });

  test('the dock and the trail do not overlap', async ({ page }) => {
    // #given
    await ready(page, '');

    // #when
    const trail = (await page.locator('#trail').boundingBox())!;
    const dock = (await page.locator('#dock').boundingBox())!;

    // #then
    const apart = trail.y + trail.height <= dock.y || dock.y + dock.height <= trail.y || trail.x + trail.width <= dock.x || dock.x + dock.width <= trail.x;
    expect(apart).toBe(true);
  });
});

for (const size of [
  { width: 800, height: 600 },
  { width: 1000, height: 700 },
]) {
  test.describe(`tablet ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('the expanded index with 40 projects stays above the trail', async ({ page }) => {
      // #given
      await ready(page, '');
      await page.evaluate(() => {
        const items = document.getElementById('project-list-items')!;
        const first = items.firstElementChild!;
        while (items.children.length < 40) items.appendChild(first.cloneNode(true));
      });

      // #when
      const trail = (await page.locator('#trail').boundingBox())!;
      const list = (await page.locator('#project-list').boundingBox())!;

      // #then
      expect(list.y + list.height).toBeLessThanOrEqual(trail.y);
    });
  });
}

import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseProjects } from '../../harvest/projects';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

const projects = parseProjects(readFileSync('projects.yaml', 'utf8'));
const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
const stationOf = (id: string): number => walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];

test('a project page opens that panel', async ({ page }) => {
  // #when
  await page.goto('/p/kept/');

  // #then
  const panel = page.locator('#panel-kept');
  await expect(panel).toBeVisible();
  await expect(panel.locator('a.visit')).toHaveAttribute('href', projects.find((p) => p.id === 'kept')!.url!);
});

test('Esc closes the panel of a project page', async ({ page }) => {
  // #given
  await page.goto('/p/kept/');
  const panel = page.locator('#panel-kept');
  await expect(panel).toBeVisible();

  // #when
  await page.keyboard.press('Escape');

  // #then
  await expect(panel).toBeHidden();
});

test('an unknown hash opens nothing', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/#nope');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.goto('/#%3Cscript%3E');

  // #then
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a seedling panel says Coming soon instead of linking', async ({ page }) => {
  // #when
  await page.goto('/p/ehlo/');

  // #then
  await expect(page.locator('#panel-ehlo .soon')).toHaveText('Coming soon');
  await expect(page.locator('#panel-ehlo a.visit')).toHaveCount(0);
});

test('number keys focus a project and travel to its tree', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.keyboard.press('3');

  // #then
  await expect(page.locator('button[data-go]').nth(2)).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf(projects[2].id)), { timeout: 10_000 });
});

test.describe('without WebGL', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
  });

  test('a project name opens its panel with Visit first', async ({ page }) => {
    // #given
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'unavailable');

    // #when
    await page.locator('button[data-go="pancakemaker"]').click();

    // #then
    const panel = page.locator('#panel-pancakemaker');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.panel-links > *').first()).toHaveText('Visit site ↗');
  });
});

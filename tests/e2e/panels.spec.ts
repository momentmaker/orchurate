import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseProjects } from '../../harvest/projects';

const projects = parseProjects(readFileSync('projects.yaml', 'utf8'));

test('a shared #id link opens that panel; Esc closes it and clears the hash', async ({ page }) => {
  // #when
  await page.goto('/#kept');

  // #then
  const panel = page.locator('#panel-kept');
  await expect(panel).toBeVisible();
  await expect(panel.locator('a.visit')).toHaveAttribute('href', projects.find((p) => p.id === 'kept')!.url!);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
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

test('clicking a list entry opens its panel with Visit first', async ({ page }) => {
  // #given
  await page.goto('/');

  // #when
  await page.locator('button[data-open="pancakemaker"]').click();

  // #then
  const panel = page.locator('#panel-pancakemaker');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.panel-links > *').first()).toHaveText('Visit site ↗');
  await expect(page).toHaveURL(/#pancakemaker$/);
});

test('a seedling panel says Coming soon instead of linking', async ({ page }) => {
  // #when
  await page.goto('/#ehlo');

  // #then
  await expect(page.locator('#panel-ehlo .soon')).toHaveText('Coming soon');
  await expect(page.locator('#panel-ehlo a.visit')).toHaveCount(0);
});

test('number keys focus a project; Enter opens it', async ({ page }) => {
  // #given
  await page.goto('/');

  // #when
  await page.keyboard.press('3');

  // #then
  await expect(page.locator('button[data-open]').nth(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator(`#panel-${projects[2].id}`)).toBeVisible();
});

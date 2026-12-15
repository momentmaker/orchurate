import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseProjects } from '../../harvest/projects';

const projects = parseProjects(readFileSync('projects.yaml', 'utf8'));

test('the orchard starts and labels every tree', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await expect(page.locator('#canvas-host canvas')).toHaveCount(1);
  await expect(page.locator('#tags .tag')).toHaveCount(projects.length);
  const kept = projects.find((p) => p.id === 'kept')!;
  await expect(page.locator('#tags .tag[data-project="kept"]')).toHaveAttribute('href', kept.url!);
});

test('jumping to a tree loads its detail data', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  const fourth = projects[3];
  const request = page.waitForRequest((r) => r.url().endsWith(`/data/${fourth.id}.json`));

  // #when
  await page.keyboard.press('4');

  // #then
  await request;
});

test('reduced motion freezes the orchard', async ({ page }) => {
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
});

test('the canvas follows the window size', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.setViewportSize({ width: 800, height: 600 });

  // #then
  await expect.poll(async () => page.locator('#canvas-host canvas').evaluate((c) => c.clientWidth)).toBe(800);
});

test('runs for ten seconds without page errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.waitForTimeout(10_000);

  // #then
  expect(errors).toEqual([]);
});

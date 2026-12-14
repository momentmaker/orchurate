import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.locator('#capture-button').click();
});

test('captures the screen as a PNG', async ({ page }) => {
  // #given
  const download = page.waitForEvent('download');

  // #when
  await page.locator('[data-capture="screen"]').click();

  // #then
  expect((await download).suggestedFilename()).toMatch(/^orchurate-\d{4}-\d{2}-\d{2}-screen\.png$/);
  await expect(page.locator('#capture-status')).toContainText('Saved');
});

test('captures the orchard as plain text', async ({ page }) => {
  // #given
  const download = page.waitForEvent('download');

  // #when
  await page.locator('[data-capture="text"]').click();

  // #then
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^orchurate-\d{4}-\d{2}-\d{2}\.txt$/);
  expect(readFileSync((await file.path())!, 'utf8')).toMatch(/^orchurate · \d{4}-\d{2}-\d{2} · (spring|summer|autumn|winter)\n/);
});

test('hides the golden option until the Anomaly is found', async ({ page }) => {
  // #then
  await expect(page.locator('[data-capture="golden"]')).toBeHidden();
});

test('the capture menu closes after a choice and on Escape', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.locator('#capture-button').click();
  await expect(page.locator('#capture-menu')).toBeVisible();

  // #when
  await page.keyboard.press('Escape');

  // #then
  await expect(page.locator('#capture-menu')).toBeHidden();
  await page.locator('#capture-button').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-capture="text"]').click();
  await download;
  await expect(page.locator('#capture-menu')).toBeHidden();
  await expect(page.locator('#capture-button')).toHaveAttribute('aria-expanded', 'false');
});

test('the capture menu stays open and shows the failure when a capture throws', async ({ page }) => {
  // #given
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = (callback: BlobCallback): void => callback(null);
  });
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.locator('#capture-button').click();

  // #when
  await page.locator('[data-capture="screen"]').click();

  // #then
  await expect(page.locator('#capture-status')).toContainText('Capture failed');
  await expect(page.locator('#capture-menu')).toBeVisible();
});

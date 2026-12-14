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

test('the capture menu stays open and names the limit when the size is capped', async ({ page }) => {
  // #given
  await page.evaluate(() => {
    const MAX_RENDERBUFFER_SIZE = 0x84e8;
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (this: WebGL2RenderingContext, pname: number) {
      return pname === MAX_RENDERBUFFER_SIZE ? 1024 : original.call(this, pname);
    };
  });
  const download = page.waitForEvent('download');

  // #when
  await page.locator('[data-capture="desktop5k"]').click();
  await download;

  // #then
  await expect(page.locator('#capture-status')).toContainText("your graphics card's limit");
  await expect(page.locator('#capture-menu')).toBeVisible();
});

test('a clean save and Escape both return focus to the capture button', async ({ page }) => {
  // #given
  const download = page.waitForEvent('download');
  await page.locator('[data-capture="text"]').focus();

  // #when
  await page.keyboard.press('Enter');
  await download;

  // #then
  await expect(page.locator('#capture-button')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('[data-capture="screen"]').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('#capture-button')).toBeFocused();
});

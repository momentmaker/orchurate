import { expect, test } from '@playwright/test';

const content = (page: import('@playwright/test').Page, selector: string) => page.locator(selector).getAttribute('content');

test('a project page has its own title, description, share image and canonical, with its panel open', async ({ page }) => {
  // #when
  await page.goto('/p/kept/');

  // #then
  await expect(page).toHaveTitle(/^kept — .* · orchurate$/);
  expect(await content(page, 'meta[name="description"]')).toBeTruthy();
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://orchurate.com/p/kept/');
  expect(await content(page, 'meta[property="og:image"]')).toMatch(/^https:\/\/orchurate\.com\/og\/kept\.png\?v=\d{12}$/);
  expect(await content(page, 'meta[name="twitter:card"]')).toBe('summary_large_image');
  await expect(page.locator('#panel-kept')).toBeVisible();
});

test('Share copies the project link', async ({ page, context }) => {
  // #given
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/p/kept/');

  // #when
  await page.locator('#panel-kept button.share').click();

  // #then
  await expect(page.locator('#panel-kept button.share')).toHaveText('Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://orchurate.com/p/kept/');
});

test('structured data parses on the home and project pages', async ({ page }) => {
  // #then
  for (const path of ['/', '/p/kept/']) {
    await page.goto(path);
    const raw = await page.locator('script[type="application/ld+json"]').textContent();
    expect(() => JSON.parse(raw ?? '')).not.toThrow();
  }
});

test('sitemap, robots and llms.txt are served', async ({ request }) => {
  // #when
  const [sitemap, robots, llms] = await Promise.all(['/sitemap.xml', '/robots.txt', '/llms.txt'].map((p) => request.get(p)));

  // #then
  expect(await sitemap.text()).toContain('<loc>https://orchurate.com/p/kept/</loc>');
  expect(await robots.text()).toContain('Sitemap: https://orchurate.com/sitemap.xml');
  expect(await llms.text()).toContain('[kept](https://orchurate.com/p/kept/)');
});

test('the home page explains what orchurate is', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('#what-is')).toContainText('What is orchurate?');
});

test('favicons and the manifest resolve', async ({ page, request }) => {
  // #given
  await page.goto('/');
  const hrefs = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').evaluateAll((els) =>
    els.map((el) => (el as HTMLLinkElement).getAttribute('href') ?? ''),
  );

  // #then
  expect(hrefs).toEqual(expect.arrayContaining(['/favicon.svg', '/icon-32.png', '/apple-touch-icon.png', '/manifest.webmanifest']));
  for (const href of hrefs) expect((await request.get(href)).status()).toBe(200);
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
});

test('visitor pages load the analytics tracker for orchurate.com only, ignoring walk hashes', async ({ page }) => {
  for (const path of ['/', '/p/kept/', '/anomaly/']) {
    // #when
    await page.goto(path);

    // #then
    const tracker = page.locator('script[data-website-id]');
    await expect(tracker).toHaveAttribute('src', 'https://analytics.jivx.com/script.js');
    await expect(tracker).toHaveAttribute('data-website-id', 'd0e039dc-9133-4094-941c-497a15090282');
    await expect(tracker).toHaveAttribute('data-domains', 'orchurate.com');
    await expect(tracker).toHaveAttribute('data-exclude-hash', 'true');
    await expect(tracker).toHaveAttribute('defer', '');
  }
});

test('the capture page used for share images loads no analytics tracker', async ({ page }) => {
  // #when
  await page.goto('/capture/');

  // #then
  await expect(page.locator('script[data-website-id]')).toHaveCount(0);
});

import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { logoSvg } from '../src/lib/logo';

const OUT = 'public';
const PNGS: Array<{ file: string; size: number; variant: 'large' | 'small' }> = [
  { file: 'icon-32.png', size: 32, variant: 'small' },
  { file: 'apple-touch-icon.png', size: 180, variant: 'large' },
  { file: 'icon-192.png', size: 192, variant: 'large' },
  { file: 'icon-512.png', size: 512, variant: 'large' },
];

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/logo.svg`, logoSvg('large'));
  writeFileSync(`${OUT}/favicon.svg`, logoSvg('small', { background: true }));
  const manifest = {
    name: 'orchurate',
    short_name: 'orchurate',
    start_url: '/',
    display: 'browser',
    theme_color: '#03060c',
    background_color: '#03060c',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
  writeFileSync(`${OUT}/manifest.webmanifest`, `${JSON.stringify(manifest, null, 2)}\n`);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const { file, size, variant } of PNGS) {
    await page.setViewportSize({ width: size, height: size });
    const svg = logoSvg(variant, { background: true }).replace('<svg ', `<svg width="${size}" height="${size}" `);
    await page.setContent(`<html><body style="margin:0;background:#03060c">${svg}</body></html>`);
    await page.screenshot({ path: `${OUT}/${file}`, clip: { x: 0, y: 0, width: size, height: size } });
  }
  await browser.close();
  console.log(`Wrote logo, favicon, ${PNGS.length} PNG icons and the manifest to ${OUT}/.`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

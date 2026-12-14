import { appendFileSync, copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import type { Overview } from '../src/lib/types';
import { pngSize } from './png';

const DIST = resolve('dist');
const PORT = 4399;
const WIDTH = 1200;
const HEIGHT = 630;
const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};

function serve(): Server {
  return createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url ?? '/', `http://localhost:${PORT}`).pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(DIST, path));
    if (!file.startsWith(DIST)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(PORT);
}

async function capture(page: Page, id: string, out: string): Promise<void> {
  await page.goto(`http://localhost:${PORT}/capture/?id=${encodeURIComponent(id)}`);
  await page.waitForSelector('body[data-capture-ready="true"], body[data-capture-error]', { timeout: 60_000 });
  const failed = await page.evaluate(() => document.body.dataset.captureError ?? null);
  if (failed !== null) throw new Error(`capture page reported: ${failed}`);
  await page.screenshot({ path: out });
  const size = pngSize(readFileSync(out));
  if (size.width !== WIDTH || size.height !== HEIGHT) throw new Error(`${out} is ${size.width}×${size.height}, expected ${WIDTH}×${HEIGHT}`);
}

async function main(): Promise<void> {
  const overview = JSON.parse(readFileSync(join(DIST, 'data/overview.json'), 'utf8')) as Overview;
  mkdirSync(join(DIST, 'og'), { recursive: true });
  const server = serve();
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  const rows: string[] = [];
  try {
    const home = join(DIST, 'og/home.png');
    await capture(page, 'home', home);
    rows.push('| home | captured |');
    for (const p of overview.projects) {
      const out = join(DIST, `og/${p.entry.id}.png`);
      try {
        await capture(page, p.entry.id, out);
        rows.push(`| ${p.entry.id} | captured |`);
      } catch (err) {
        copyFileSync(home, out);
        rows.push(`| ${p.entry.id} | fell back to the home image (${(err as Error).message}) |`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  const summary = ['## Share images', '', '| page | result |', '|---|---|', ...rows, ''].join('\n');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
}

main().catch((err: unknown) => {
  console.error('Share images failed (the home image is required):', err);
  process.exit(1);
});

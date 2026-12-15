import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Overview, ProjectDetail } from '../src/lib/types';
import { profileFiles } from '../src/profile/files';

const DIST = 'dist';
const FONT = 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2';

const overview = JSON.parse(readFileSync(join(DIST, 'data/overview.json'), 'utf8')) as Overview;
const details = new Map<string, ProjectDetail>();
for (const p of overview.projects.filter((x) => x.hasDetail)) {
  details.set(p.entry.id, JSON.parse(readFileSync(join(DIST, 'data', `${p.entry.id}.json`), 'utf8')) as ProjectDetail);
}

const files = profileFiles({ overview, details, date: new Date(overview.generatedAt), fontBase64: readFileSync(FONT).toString('base64') });
const out = join(DIST, 'profile');
mkdirSync(out, { recursive: true });
for (const f of files) writeFileSync(join(out, f.name), f.body);
const largest = files.reduce((a, b) => (Buffer.byteLength(b.body) > Buffer.byteLength(a.body) ? b : a));
console.log(`Profile: ${files.length} files in ${out}; largest ${largest.name} at ${(Buffer.byteLength(largest.body) / 1024).toFixed(1)} KB.`);

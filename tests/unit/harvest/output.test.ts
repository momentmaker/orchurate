import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Overview, ProjectDetail } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { renderSummary, writeOutputs } from '../../../harvest/output';

const seed = seedlingOverview({ id: 'ehlo', name: 'ehlo', tagline: 't', kind: 'extension', zone: 'grove', links: [] });
const grown = {
  ...seed,
  entry: { ...seed.entry, id: 'kept', name: 'kept' },
  status: 'grown' as const,
  glyphs: { chars: ['a', 'b'], file: [0, 0], line: [1, 1] },
  hasDetail: true,
};
const overview: Overview = { generatedAt: '2026-12-13T00:00:00.000Z', charset: ['a'], projects: [grown, seed], anomaly: null, guestbook: [] };
const details: ProjectDetail[] = [{ id: 'kept', files: ['a.ts'], glyphs: grown.glyphs, commits: [] }];

describe('writeOutputs', () => {
  it('writes overview.json and one file per detail, replacing stale files', async () => {
    // #given
    const dir = mkdtempSync(join(tmpdir(), 'out-'));
    writeFileSync(join(dir, 'stale.json'), '{}');

    // #when
    const written = await writeOutputs(dir, overview, details);

    // #then
    expect(written.map((p) => p.replace(dir, ''))).toEqual(['/overview.json', '/kept.json']);
    expect(JSON.parse(readFileSync(join(dir, 'overview.json'), 'utf8'))).toEqual(overview);
    expect(existsSync(join(dir, 'stale.json'))).toBe(false);
  });
});

describe('renderSummary', () => {
  it('lists each project and the warnings', () => {
    // #when
    const text = renderSummary(overview, ['gone: could not read o/gone']);

    // #then
    expect(text).toContain('| kept | grown | 2 |');
    expect(text).toContain('| ehlo | seedling | 0 |');
    expect(text).toContain('- gone: could not read o/gone');
  });

  it('says so when there are no warnings', () => {
    // #then
    expect(renderSummary(overview, [])).toContain('No warnings.');
  });
});

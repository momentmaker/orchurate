import { describe, expect, it } from 'vitest';
import type { ProjectEntry } from '../../../src/lib/types';
import type { FetchFn } from '../../../harvest/github';
import { runGit } from '../../../harvest/git';
import { collectCharset, harvestAll, harvestProject, type HarvestDeps } from '../../../harvest/harvest';
import { MARKER_TEXT } from '../../../src/orchard/timeline';
import { WEATHER_TEXT } from '../../../src/orchard/weather';
import { makeRepo } from '../../helpers/git-fixture';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x00]);

const repoDir = makeRepo([
  { message: 'chore: first', time: 1_700_000_000, files: { 'src/main.ts': 'export const a = 1;\n', 'logo.png': png } },
  {
    message: 'feat: grow 🌱',
    time: 1_700_000_100,
    files: {
      'src/main.ts': 'export const a = 1;\nexport const b = 2;\n',
      'src/lib/util.ts': 'export function grow() {\n  return "tree";\n}\n',
      'node_modules/dep/index.js': 'module.exports = 1;\n',
      'README.md': '# demo\n',
    },
  },
]);

const imagesOnly = makeRepo([{ message: 'art', time: 1_700_000_000, files: { 'a.png': png } }]);

const okFetch: FetchFn = async (url) => {
  if (url === 'https://api.github.com/graphql') {
    return new Response(JSON.stringify({ data: { repository: { discussion: { comments: {
      pageInfo: { hasPreviousPage: false, startCursor: null },
      nodes: [{ author: { login: 'ada' }, bodyText: 'hi 🌻', createdAt: '2026-12-01T00:00:00Z', isMinimized: false }],
    } } } } }));
  }
  if (url.endsWith('/releases?per_page=12')) {
    return new Response(
      JSON.stringify([{ name: 'v1', tag_name: 'v1', published_at: '2026-01-01T00:00:00Z', html_url: 'https://g/r', draft: false }]),
    );
  }
  return new Response(JSON.stringify({ license: { spdx_id: 'MIT' } }));
};

function deps(overrides: Partial<HarvestDeps> = {}): HarvestDeps {
  return {
    git: runGit,
    fetchFn: okFetch,
    repoUrl: (repo) => (repo === 'o/images' ? imagesOnly : repo === 'o/demo' ? repoDir : '/nonexistent/repo'),
    now: () => new Date('2026-12-13T00:00:00Z'),
    ...overrides,
  };
}

const entry = (id: string, repo?: string): ProjectEntry => ({
  id, name: id, repo, url: repo ? 'https://example.com/' : undefined, tagline: 't', kind: 'app', zone: 'grove', links: [],
});

describe('harvestProject', () => {
  it('grows a tree from a real repo, skipping binaries and vendored code', async () => {
    // #when
    const { overview, detail, warnings } = await harvestProject(entry('demo', 'o/demo'), deps());

    // #then
    expect(warnings).toEqual([]);
    expect(overview.status).toBe('grown');
    expect(detail!.files).toEqual(['README.md', 'src/lib/util.ts', 'src/main.ts']);
    expect(overview.totals).toEqual({ commits: 2, added: 7, deleted: 0, years: { '2023': 2 } });
    expect(overview.commits[0].m).toBe('feat: grow 🌱');
    expect(overview.license).toBe('MIT');
    expect(overview.releases).toEqual([{ name: 'v1', date: '2026-01-01T00:00:00Z', url: 'https://g/r' }]);
    expect(overview.languages).toEqual(['TypeScript']);
    expect(detail!.glyphs.chars.length).toBeGreaterThan(0);
    expect(overview.glyphs.chars).toEqual(detail!.glyphs.chars.slice(0, overview.glyphs.chars.length));
    expect(overview.hasDetail).toBe(true);
    expect(overview.firstCommit).toEqual({ t: 1_700_000_000, m: 'chore: first' });
  });

  it('turns an unreadable repo into a seedling with a warning', async () => {
    // #when
    const { overview, detail, warnings } = await harvestProject(entry('gone', 'o/gone'), deps());

    // #then
    expect(overview.status).toBe('seedling');
    expect(overview.entry.url).toBe('https://example.com/');
    expect(detail).toBeNull();
    expect(warnings[0]).toMatch(/^gone: could not read o\/gone/);
  });

  it('turns a repo with no source files into a seedling', async () => {
    // #when
    const { overview, warnings } = await harvestProject(entry('images', 'o/images'), deps());

    // #then
    expect(overview.status).toBe('seedling');
    expect(warnings[0]).toMatch(/no source files after filtering/);
  });

  it('keeps the tree when the GitHub API fails', async () => {
    // #given
    const failing: FetchFn = async () => new Response('', { status: 502 });

    // #when
    const { overview, warnings } = await harvestProject(entry('demo', 'o/demo'), deps({ fetchFn: failing }));

    // #then
    expect(overview.status).toBe('grown');
    expect(overview.license).toBeNull();
    expect(overview.releases).toEqual([]);
    expect(warnings[0]).toMatch(/GitHub API facts unavailable/);
  });

  it('returns a seedling for an entry without a repo', async () => {
    // #when
    const { overview, detail } = await harvestProject(entry('ehlo'), deps());

    // #then
    expect(overview.status).toBe('seedling');
    expect(detail).toBeNull();
  });
});

describe('harvestAll', () => {
  it('collects results in order with a charset covering glyphs, messages and names', async () => {
    // #when
    const { overview, details } = await harvestAll([entry('demo', 'o/demo'), entry('ehlo')], deps());

    // #then
    expect(overview.generatedAt).toBe('2026-12-13T00:00:00.000Z');
    expect(overview.projects.map((p) => p.entry.id)).toEqual(['demo', 'ehlo']);
    expect(details.map((d) => d.id)).toEqual(['demo']);
    expect(overview.anomaly).toMatchObject({ char: 'c', projectId: 'demo', message: 'chore: first' });
    expect(overview.guestbook).toEqual([]);
    expect(overview.charset).toContain('🌱');
    expect(overview.charset).toContain('h');
    expect(overview.charset).toContain('@');
    expect(overview.charset.some((c) => /\s/.test(c))).toBe(false);
  });

  it('reads guestbook seeds when configured', async () => {
    // #when
    const { overview } = await harvestAll([entry('demo', 'o/demo')], deps({ token: 't', guestbook: { repo: 'o/r', discussionNumber: 1 } }));

    // #then
    expect(overview.guestbook).toEqual([{ author: 'ada', text: 'hi 🌻', createdAt: '2026-12-01T00:00:00Z', golden: false }]);
    expect(overview.charset).toContain('🌻');
  });

  it('warns and continues when the guestbook cannot be read', async () => {
    // #when
    const { overview, warnings } = await harvestAll([entry('demo', 'o/demo')], deps({ guestbook: { repo: 'o/r', discussionNumber: 1 } }));

    // #then
    expect(overview.guestbook).toEqual([]);
    expect(warnings.some((w) => w.startsWith('guestbook: comments unavailable'))).toBe(true);
  });

  it('keeps only the newest sixty seeds in the overview', async () => {
    // #given
    const nodes = Array.from({ length: 80 }, (_, i) => ({
      author: { login: `a${i}` }, bodyText: `seed ${i}`, createdAt: new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString(), isMinimized: false,
    }));
    const manySeeds: FetchFn = async (url, init) =>
      url === 'https://api.github.com/graphql'
        ? new Response(JSON.stringify({ data: { repository: { discussion: { comments: { pageInfo: { hasPreviousPage: false, startCursor: null }, nodes } } } } }))
        : okFetch(url, init);

    // #when
    const { overview } = await harvestAll([entry('ehlo')], deps({ token: 't', fetchFn: manySeeds, guestbook: { repo: 'o/r', discussionNumber: 1 } }));

    // #then
    expect(overview.guestbook).toHaveLength(60);
    expect(overview.guestbook[0].text).toBe('seed 79');
  });
});

describe('collectCharset', () => {
  it('is sorted and unique', () => {
    // #when
    const charset = collectCharset([], []);

    // #then
    expect(charset).toEqual([...new Set(charset)].sort());
  });
});

describe('collectCharset markers', () => {
  it('always carries the characters the month markers draw', () => {
    // #when
    const charset = collectCharset([], []);

    // #then
    for (const c of Array.from(MARKER_TEXT)) if (!/\s/.test(c)) expect(charset).toContain(c);
  });
});

describe('collectCharset weather', () => {
  it('always carries the weather glyphs', () => {
    // #when
    const charset = collectCharset([], []);

    // #then
    for (const c of Array.from(WEATHER_TEXT)) expect(charset).toContain(c);
  });
});

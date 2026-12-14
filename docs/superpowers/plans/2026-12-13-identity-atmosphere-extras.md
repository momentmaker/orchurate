# Identity, Atmosphere & Extras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make orchurate.com recognizable, shareable and discoverable (logo, per-project pages, share images, SEO/AEO), give the scene a layered sky, and add wallpaper capture, the Anomaly, a giscus seed guestbook and a synthesized soundscape.

**Architecture:** Everything builds on the v1 data flow (`projects.yaml` → harvest → `public/data/*.json` → static Astro pages + Three.js orchard). The harvest gains first commits, the Anomaly and guestbook seeds; pure modules (`src/lib/seo.ts`, `src/orchard/atmosphere.ts`, `src/sound/score.ts`, …) hold every decision and are unit-tested; thin Three.js/DOM modules attach to the orchard through an extended `OrchardHandle`. Share images are CI screenshots of a capture mode of the real orchard.

**Tech Stack:** existing — Astro 7, Three.js, TypeScript, Vitest, Playwright, `tsx`, GitHub Actions/Pages; new — giscus (third-party, lazy), Web Audio API.

**Spec:** `docs/superpowers/specs/2026-12-13-orchurate-identity-atmosphere-extras-design.md` (builds on `docs/superpowers/specs/2026-12-13-orchurate-orchard-v1-design.md`).

## Global Constraints

- All v1 constraints still hold: two-click rule; no links to sites that don't exist; repo/API/link problems warn instead of failing; untrusted text never rendered as HTML; fallbacks for no JS / reduced motion / no WebGL; JS ≤ 300 KB gzip.
- Site origin is `https://orchurate.com`; data files are fetched from absolute paths (`/data/...`) because pages now live at `/` and `/p/<id>/`.
- Home title `orchurate — open source, grown in public`; home description "An orchard of open source projects by momentmaker. Every tree is grown from its project's real code; every pulse is a real commit."
- Project page path `/p/<id>/`; title `<name> — <tagline> · orchurate`; description = tagline.
- Share images 1200×630 at `/og/<id>.png` and `/og/home.png`, referenced as `https://orchurate.com/og/<id>.png?v=<stamp>`; each ≤ 600 KB.
- `/anomaly/` and `/capture/` are `noindex` and excluded from `sitemap.xml` and `llms.txt`.
- Wallpaper sizes: screen (window × DPR), 5120×2880, 1290×2796; capped to the GPU limit keeping aspect; ASCII grid 160×60.
- Anomaly gold `#fff1a8`, glyph 1.3× size, click radius 10 CSS px, camera within one tree; `localStorage['orchurate.anomaly']`.
- Guestbook: giscus with `data-mapping="number"`, `data-reactions-enabled="0"`, `data-emit-metadata="0"`, `data-input-position="top"`, `data-theme="https://orchurate.com/giscus-theme.css"`, `data-lang="en"`, `data-loading="lazy"`; seeds cut to 140 code points; newest 60 drawn; golden marker `✦<char>✦`.
- Atmosphere numbers exactly as spec §8.1–8.2 (star/aurora/forest/fog tables, moon formula, parallax factors 0.02 / 0.33 / 0.66, 1,500/600 stars, 40 forest trees × 150/60 points).
- Sound: off by default, `localStorage['orchurate.sound']`, AudioContext only after a user gesture, master gain 0.35, C-major pentatonic, birds/min dawn 12 / day 4 / dusk 1 / night 0, ≤ 6 leaf ticks per second.
- American English in all copy (user rule).
- Tests use `// #given / #when / #then` comments where a test has distinct phases (user rule); exported functions have explicit return types (user rule).

## Review Focus

1. **Guestbook comments containing HTML, scripts, emoji or very long text**: shown only as glyphs or via `textContent`, cut by code points — tested in Task 2.
2. **A tagline or name containing `</script>` or quotes**: JSON-LD must not break out of its `<script>` tag — tested in Task 3.
3. **A GPU whose maximum render size is below 5K**: the wallpaper is capped with the aspect ratio kept and the visitor told — tested in Task 8.
4. **An Anomaly character the font can't draw (emoji, CJK)**: still chosen, still findable (drawn as `·` in gold), marker uses the real character — tested in Task 1 and Task 10.
5. **A returning visitor who left sound "on"**: no AudioContext until their first gesture (browser autoplay rules) — tested in Task 14.

---

## File Structure

```
src/lib/languages.ts          (moved from harvest/) language map, languageOf, topLanguages
src/lib/golden.ts             goldenMarker()
src/lib/seo.ts                site constants, page meta, JSON-LD builders, jsonLdScript
src/lib/sitemap.ts            sitemapXml, robotsTxt
src/lib/llms.ts               llmsTxt
src/lib/logo.ts               logo dot generator + SVG
src/config/guestbook.ts       giscus/Discussions config + guestbookEnabled/discussionUrl
harvest/anomaly.ts            firstVisibleChar, findAnomaly
harvest/guestbook.ts          fetchComments (GraphQL), toSeeds
src/layouts/OrchardLayout.astro   page shell shared by / and /p/<id>/
src/components/Head.astro     meta, OG, icons, JSON-LD
src/components/AnomalyPanel.astro
src/components/GuestbookPanel.astro
src/pages/p/[id].astro, anomaly.astro, capture.astro, sitemap.xml.ts, robots.txt.ts, llms.txt.ts
src/orchard/atmosphere.ts     pure: moon, atmosphereFor
src/orchard/atmosphere-view.ts  stars, moon, aurora, forest, fog
src/orchard/extras.ts         attachExtras: wires atmosphere, capture, anomaly, nursery, sound
src/orchard/capture.ts        pure sizes/ASCII + renderPng/asciiFromScene/downloadBlob
src/orchard/capture-mode.ts   share-image capture page logic
src/orchard/anomaly.ts        pure anomalyHit
src/orchard/nursery.ts        pure seed growth/layout
src/orchard/nursery-view.ts   seed trees + seed tag
src/sound/score.ts            pure mappings
src/sound/engine.ts           Web Audio graph
src/ui/anomaly-store.ts       localStorage unlock
src/ui/anomaly-ui.ts          reveal unlock elements
src/ui/capture-menu.ts        Capture scan menu
src/ui/guestbook.ts           giscus attributes + lazy mount
src/ui/sound-toggle.ts        speaker toggle
scripts/make-icons.ts, scripts/png.ts, scripts/capture-og.ts
public/logo.svg, favicon.svg, icon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png, manifest.webmanifest, giscus-theme.css
```

Modified: `src/lib/types.ts`, `harvest/history.ts`, `harvest/harvest.ts`, `harvest/cli.ts`, `src/pages/index.astro`, `src/components/ProjectPanel.astro`, `src/styles/global.css`, `src/ui/panels.ts`, `src/orchard/{scene,camera,materials,tree-view,sap-view,life,main,loader,seasons}.ts`, `scripts/budgets.ts`, `scripts/check-size.ts`, `.github/workflows/deploy.yml`, `package.json`, `README.md`.

---

### Task 1: Shared languages, first commits and the Anomaly

**Files:**
- Move: `harvest/languages.ts` → `src/lib/languages.ts`; `tests/unit/harvest/languages.test.ts` → `tests/unit/lib/languages.test.ts`
- Create: `harvest/anomaly.ts`, `tests/unit/harvest/anomaly.test.ts`
- Modify: `src/lib/types.ts`, `harvest/history.ts`, `harvest/harvest.ts`, `tests/unit/harvest/history.test.ts`, `tests/unit/harvest/harvest.test.ts`, `tests/unit/harvest/output.test.ts`

**Interfaces:**
- Consumes: v1 harvest modules.
- Produces:
  - `src/lib/languages.ts`: `languageOf(path: string): string | null`, `topLanguages(files, n?): string[]`.
  - `src/lib/types.ts`: `FirstCommit { t: number; m: string }`, `Anomaly { char: string; projectId: string; message: string; date: string; glyphIndex: number }`, `Seed { author: string; text: string; createdAt: string; golden: boolean }`; `OverviewProject.firstCommit: FirstCommit | null`; `Overview.anomaly: Anomaly | null`; `Overview.guestbook: Seed[]`.
  - `parseGitLog(...)` now returns `{ commits, totals, first: FirstCommit | null }`.
  - `harvest/anomaly.ts`: `firstVisibleChar(message: string): string | null`, `findAnomaly(projects: OverviewProject[]): Anomaly | null`.
  - `collectCharset(projects, details, extraText?: string[]): string[]`.

- [ ] **Step 1: Move the language module and its test**

```bash
git mv harvest/languages.ts src/lib/languages.ts
mkdir -p tests/unit/lib
git mv tests/unit/harvest/languages.test.ts tests/unit/lib/languages.test.ts
sed -i '' "s#'../../../harvest/languages'#'../../../src/lib/languages'#" tests/unit/lib/languages.test.ts
sed -i '' "s#from './languages'#from '../src/lib/languages'#" harvest/harvest.ts
```

- [ ] **Step 2: Write the failing tests**

Append to `tests/unit/lib/languages.test.ts`:

```ts
describe('languageOf', () => {
  it('maps known extensions and ignores the rest', () => {
    expect(languageOf('src/a.ts')).toBe('TypeScript');
    expect(languageOf('main.RS')).toBe('Rust');
    expect(languageOf('README.md')).toBeNull();
    expect(languageOf('Makefile')).toBeNull();
  });
});
```

and change its import line to `import { languageOf, topLanguages } from '../../../src/lib/languages';`.

In `tests/unit/harvest/history.test.ts`, replace the `'returns nothing for empty output'` test and add one:

```ts
  it('reports the oldest commit as first', () => {
    expect(parseGitLog(output, pathIndex).first).toEqual({ t: 100, m: 'chore: first' });
  });

  it('returns nothing for empty output', () => {
    expect(parseGitLog('', pathIndex)).toEqual({ commits: [], totals: { commits: 0, added: 0, deleted: 0 }, first: null });
  });
```

Create `tests/unit/harvest/anomaly.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { OverviewProject } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { findAnomaly, firstVisibleChar } from '../../../harvest/anomaly';

function project(id: string, first: { t: number; m: string } | null, glyphs = 10): OverviewProject {
  const base = seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] });
  return {
    ...base,
    status: 'grown',
    firstCommit: first,
    glyphs: { chars: Array(glyphs).fill('a'), file: Array(glyphs).fill(0), line: Array(glyphs).fill(1) },
  };
}

describe('firstVisibleChar', () => {
  it('skips whitespace and keeps whole code points', () => {
    expect(firstVisibleChar('  init')).toBe('i');
    expect(firstVisibleChar('🌱 first')).toBe('🌱');
    expect(firstVisibleChar('   ')).toBeNull();
  });
});

describe('findAnomaly', () => {
  it('picks the earliest first commit across projects', () => {
    // #given
    const projects = [project('late', { t: 200, m: 'later' }), project('early', { t: 100, m: 'Initial commit' })];

    // #when
    const anomaly = findAnomaly(projects);

    // #then
    expect(anomaly).toMatchObject({ char: 'I', projectId: 'early', message: 'Initial commit', date: new Date(100_000).toISOString() });
    expect(anomaly!.glyphIndex).toBeGreaterThanOrEqual(0);
    expect(anomaly!.glyphIndex).toBeLessThan(10);
  });

  it('is deterministic', () => {
    const projects = [project('early', { t: 100, m: 'x' })];
    expect(findAnomaly(projects)).toEqual(findAnomaly(projects));
  });

  it('keeps characters the font cannot draw', () => {
    expect(findAnomaly([project('p', { t: 1, m: '你好' })])!.char).toBe('你');
  });

  it('skips empty messages, seedlings and projects without glyphs', () => {
    // #given
    const projects = [project('blank', { t: 1, m: '   ' }), project('none', null), project('bare', { t: 2, m: 'go' }, 0)];

    // #then
    expect(findAnomaly(projects)).toBeNull();
  });

  it('breaks ties by list order', () => {
    expect(findAnomaly([project('a', { t: 5, m: 'a' }), project('b', { t: 5, m: 'b' })])!.projectId).toBe('a');
  });
});
```

In `tests/unit/harvest/harvest.test.ts`, inside `'grows a tree from a real repo, …'` add:

```ts
    expect(overview.firstCommit).toEqual({ t: 1_700_000_000, m: 'chore: first' });
```

and inside the `harvestAll` test add:

```ts
    expect(overview.anomaly).toMatchObject({ char: 'c', projectId: 'demo', message: 'chore: first' });
    expect(overview.guestbook).toEqual([]);
```

In `tests/unit/harvest/output.test.ts`, change the overview literal to:

```ts
const overview: Overview = { generatedAt: '2026-12-13T00:00:00.000Z', charset: ['a'], projects: [grown, seed], anomaly: null, guestbook: [] };
```

- [ ] **Step 3: Run them to verify they fail**

Run: `npx vitest run`
Expected: FAIL — `languageOf` not exported, `first` missing, `harvest/anomaly` not found, `firstCommit`/`anomaly` undefined.

- [ ] **Step 4: Implement**

`src/lib/languages.ts` — replace the `topLanguages` body and add `languageOf` (keep the `LANGUAGES` map as is):

```ts
export function languageOf(path: string): string | null {
  const base = path.split('/').pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return null;
  return LANGUAGES[base.slice(dot + 1).toLowerCase()] ?? null;
}

export function topLanguages(files: { path: string; lines: number }[], n = 3): string[] {
  const weights = new Map<string, number>();
  for (const file of files) {
    const language = languageOf(file.path);
    if (language) weights.set(language, (weights.get(language) ?? 0) + file.lines);
  }
  return [...weights.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([language]) => language);
}
```

`src/lib/types.ts` — add after `Release`:

```ts
export interface FirstCommit {
  t: number;
  m: string;
}

export interface Anomaly {
  char: string;
  projectId: string;
  message: string;
  date: string;
  glyphIndex: number;
}

export interface Seed {
  author: string;
  text: string;
  createdAt: string;
  golden: boolean;
}
```

add `firstCommit: FirstCommit | null;` to `OverviewProject` (after `languages`), and to `Overview` add:

```ts
  anomaly: Anomaly | null;
  guestbook: Seed[];
```

`harvest/history.ts` — change the signature and track the oldest record:

```ts
import { DETAIL_COMMITS, type CommitRecord, type FirstCommit, type Totals } from '../src/lib/types';
```

```ts
export function parseGitLog(
  output: string,
  pathIndex: Map<string, number>,
  cap: number = DETAIL_COMMITS,
): { commits: CommitRecord[]; totals: Totals; first: FirstCommit | null } {
  const commits: CommitRecord[] = [];
  const totals: Totals = { commits: 0, added: 0, deleted: 0 };
  let first: FirstCommit | null = null;
```

inside the loop, right after computing `t` and `m`, add `first = { t, m };`, and return `{ commits, totals, first }`.

`harvest/anomaly.ts`:

```ts
import { seeded } from '../src/lib/prng';
import type { Anomaly, OverviewProject } from '../src/lib/types';

export function firstVisibleChar(message: string): string | null {
  for (const c of Array.from(message)) if (!/\s/.test(c)) return c;
  return null;
}

export function findAnomaly(projects: OverviewProject[]): Anomaly | null {
  let best: { project: OverviewProject; char: string; t: number; m: string } | null = null;
  for (const project of projects) {
    if (!project.firstCommit || project.glyphs.chars.length === 0) continue;
    const char = firstVisibleChar(project.firstCommit.m);
    if (!char) continue;
    if (!best || project.firstCommit.t < best.t) best = { project, char, ...project.firstCommit };
  }
  if (!best) return null;
  const count = best.project.glyphs.chars.length;
  return {
    char: best.char,
    projectId: best.project.entry.id,
    message: best.m,
    date: new Date(best.t * 1000).toISOString(),
    glyphIndex: Math.floor(seeded(best.project.entry.id, 'anomaly')() * count),
  };
}
```

`harvest/harvest.ts`:
- import `findAnomaly` from `./anomaly`;
- in `seedlingOverview` add `firstCommit: null,`;
- in `harvestProject` destructure `const { commits, totals, first } = parseGitLog(log, pathIndex, DETAIL_COMMITS);` and add `firstCommit: first,` to the grown overview;
- change `collectCharset`:

```ts
export function collectCharset(projects: OverviewProject[], details: ProjectDetail[], extraText: string[] = []): string[] {
  const set = new Set<string>(['@', '*', '·', '✦']);
  const addText = (text: string) => {
    for (const c of Array.from(text)) set.add(c);
  };
  for (const p of projects) {
    p.glyphs.chars.forEach((c) => set.add(c));
    p.commits.forEach((c) => addText(c.m));
    addText(p.entry.name);
  }
  for (const d of details) {
    d.glyphs.chars.forEach((c) => set.add(c));
    d.commits.forEach((c) => addText(c.m));
  }
  extraText.forEach(addText);
  return [...set].filter((c) => !/\s/.test(c)).sort();
}
```

- in `harvestAll`, build the overview as:

```ts
  const anomaly = findAnomaly(projects);
  return {
    overview: {
      generatedAt: deps.now().toISOString(),
      charset: collectCharset(projects, details, anomaly ? [anomaly.char] : []),
      projects,
      anomaly,
      guestbook: [],
    },
    details,
    warnings,
  };
```

- [ ] **Step 5: Run the tests and the type check**

Run: `npx vitest run && npx astro check`
Expected: PASS; 0 errors.

- [ ] **Step 6: Commit**

```bash
git add -A src/lib harvest tests/unit
git commit -m "feat(harvest): record first commits and choose the Anomaly

The language map moves to src/lib so the client can share it."
```

---

### Task 2: Guestbook seeds from GitHub Discussions

**Files:**
- Create: `src/config/guestbook.ts`, `src/lib/golden.ts`, `harvest/guestbook.ts`, `tests/unit/harvest/guestbook.test.ts`
- Modify: `harvest/harvest.ts`, `harvest/cli.ts`, `.github/workflows/deploy.yml`, `tests/unit/harvest/harvest.test.ts`, `tests/unit/workflow.test.ts`

**Interfaces:**
- Consumes: `Seed`, `Anomaly` (Task 1); `FetchFn` (`harvest/github.ts`).
- Produces:
  - `src/config/guestbook.ts`: `interface GuestbookConfig { repo: string; repoId: string; category: string; categoryId: string; discussionNumber: number | null }`, `GUESTBOOK: GuestbookConfig`, `guestbookEnabled(c?: GuestbookConfig): boolean`, `discussionUrl(c?: GuestbookConfig): string | null`.
  - `src/lib/golden.ts`: `goldenMarker(char: string): string`.
  - `harvest/guestbook.ts`: `SEED_TEXT_MAX = 140`, `MAX_COMMENTS = 500`, `interface RawComment { author: { login: string } | null; bodyText: string; createdAt: string; isMinimized: boolean }`, `toSeeds(comments: RawComment[], anomalyChar: string | null): Seed[]` (newest first), `fetchComments(repo: string, number: number, fetchFn: FetchFn, token: string | undefined): Promise<RawComment[]>`.
  - `HarvestDeps.guestbook?: { repo: string; discussionNumber: number } | null`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/harvest/guestbook.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { FetchFn } from '../../../harvest/github';
import { fetchComments, SEED_TEXT_MAX, toSeeds, type RawComment } from '../../../harvest/guestbook';
import { goldenMarker } from '../../../src/lib/golden';

const comment = (over: Partial<RawComment> = {}): RawComment => ({
  author: { login: 'ada' }, bodyText: 'hello orchard', createdAt: '2026-12-01T00:00:00Z', isMinimized: false, ...over,
});

describe('toSeeds', () => {
  it('keeps visible comments, newest first', () => {
    // #given
    const comments = [comment({ createdAt: '2026-12-01T00:00:00Z' }), comment({ createdAt: '2026-12-05T00:00:00Z', bodyText: 'newer' })];

    // #then
    expect(toSeeds(comments, null).map((s) => s.text)).toEqual(['newer', 'hello orchard']);
  });

  it('skips minimized comments and names deleted accounts ghost', () => {
    const seeds = toSeeds([comment({ isMinimized: true }), comment({ author: null })], null);
    expect(seeds).toEqual([{ author: 'ghost', text: 'hello orchard', createdAt: '2026-12-01T00:00:00Z', golden: false }]);
  });

  it('cuts text to 140 code points without splitting emoji', () => {
    // #when
    const [seed] = toSeeds([comment({ bodyText: '🌱'.repeat(SEED_TEXT_MAX + 20) })], null);

    // #then
    expect(Array.from(seed.text)).toHaveLength(SEED_TEXT_MAX);
    expect(seed.text).not.toMatch(/[\uD800-\uDBFF]$/);
  });

  it('keeps markup as literal text', () => {
    expect(toSeeds([comment({ bodyText: '<script>alert(1)</script>' })], null)[0].text).toBe('<script>alert(1)</script>');
  });

  it('marks golden seeds and strips the marker', () => {
    // #when
    const [seed] = toSeeds([comment({ bodyText: `${goldenMarker('c')} found it` })], 'c');

    // #then
    expect(seed).toMatchObject({ golden: true, text: 'found it' });
  });

  it('ignores the marker when there is no Anomaly or it does not match', () => {
    expect(toSeeds([comment({ bodyText: `${goldenMarker('c')} hi` })], null)[0].golden).toBe(false);
    expect(toSeeds([comment({ bodyText: `${goldenMarker('x')} hi` })], 'c')[0].golden).toBe(false);
  });
});

describe('fetchComments', () => {
  const page = (nodes: RawComment[], hasNextPage: boolean, endCursor: string | null) =>
    new Response(JSON.stringify({ data: { repository: { discussion: { comments: { pageInfo: { hasNextPage, endCursor }, nodes } } } } }));

  it('pages through all comments', async () => {
    // #given
    const bodies: string[] = [];
    const fetchFn: FetchFn = async (_url, init) => {
      bodies.push(String(init?.body));
      return bodies.length === 1 ? page([comment()], true, 'c1') : page([comment({ bodyText: 'second' })], false, null);
    };

    // #when
    const comments = await fetchComments('o/r', 7, fetchFn, 'token');

    // #then
    expect(comments.map((c) => c.bodyText)).toEqual(['hello orchard', 'second']);
    expect(JSON.parse(bodies[1]).variables).toMatchObject({ owner: 'o', name: 'r', number: 7, after: 'c1' });
  });

  it('needs a token', async () => {
    await expect(fetchComments('o/r', 7, async () => page([], false, null), undefined)).rejects.toThrow('GITHUB_TOKEN');
  });

  it('throws on GraphQL errors', async () => {
    const fetchFn: FetchFn = async () => new Response(JSON.stringify({ errors: [{ message: 'Could not resolve' }] }));
    await expect(fetchComments('o/r', 7, fetchFn, 't')).rejects.toThrow('Could not resolve');
  });
});
```

In `tests/unit/harvest/harvest.test.ts`, extend `okFetch` with a GraphQL branch at its top:

```ts
  if (url === 'https://api.github.com/graphql') {
    return new Response(JSON.stringify({ data: { repository: { discussion: { comments: {
      pageInfo: { hasNextPage: false, endCursor: null },
      nodes: [{ author: { login: 'ada' }, bodyText: 'hi 🌻', createdAt: '2026-12-01T00:00:00Z', isMinimized: false }],
    } } } } }));
  }
```

and add to the `harvestAll` describe:

```ts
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
```

In `tests/unit/workflow.test.ts`, change the `jobs` type to include `on` and replace the deploy-only permission test:

```ts
interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, { permissions?: Record<string, string>; 'timeout-minutes'?: number }>;
}
```

```ts
  it('gives Pages and OIDC write access to the deploy job only', () => {
    expect(workflow.jobs.deploy.permissions).toEqual({ pages: 'write', 'id-token': 'write' });
    expect(workflow.jobs.build.permissions).toEqual({ contents: 'read', discussions: 'read' });
  });

  it('rebuilds when guestbook comments change', () => {
    expect(workflow.on.discussion_comment).toEqual({ types: ['created', 'edited', 'deleted'] });
  });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run`
Expected: FAIL — modules missing; workflow assertions fail.

- [ ] **Step 3: Implement**

`src/config/guestbook.ts`:

```ts
export interface GuestbookConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  discussionNumber: number | null;
}

export const GUESTBOOK: GuestbookConfig = {
  repo: 'momentmaker/orchurate',
  repoId: '',
  category: 'Seeds',
  categoryId: '',
  discussionNumber: null,
};

export function guestbookEnabled(c: GuestbookConfig = GUESTBOOK): boolean {
  return c.discussionNumber !== null && c.repoId !== '' && c.categoryId !== '';
}

export function discussionUrl(c: GuestbookConfig = GUESTBOOK): string | null {
  return c.discussionNumber === null ? null : `https://github.com/${c.repo}/discussions/${c.discussionNumber}`;
}
```

`src/lib/golden.ts`:

```ts
export function goldenMarker(char: string): string {
  return `✦${char}✦`;
}
```

`harvest/guestbook.ts`:

```ts
import { goldenMarker } from '../src/lib/golden';
import type { Seed } from '../src/lib/types';
import type { FetchFn } from './github';

export const SEED_TEXT_MAX = 140;
export const MAX_COMMENTS = 500;

export interface RawComment {
  author: { login: string } | null;
  bodyText: string;
  createdAt: string;
  isMinimized: boolean;
}

const QUERY = `query($owner:String!,$name:String!,$number:Int!,$after:String){repository(owner:$owner,name:$name){discussion(number:$number){comments(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{author{login} bodyText createdAt isMinimized}}}}}`;

interface CommentsPage {
  data?: { repository?: { discussion?: { comments: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: RawComment[] } } | null } };
  errors?: { message: string }[];
}

export async function fetchComments(repo: string, number: number, fetchFn: FetchFn, token: string | undefined): Promise<RawComment[]> {
  if (!token) throw new Error('reading Discussions needs GITHUB_TOKEN');
  const [owner, name] = repo.split('/');
  const comments: RawComment[] = [];
  let after: string | null = null;
  do {
    const res = await fetchFn('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'orchurate-harvest' },
      body: JSON.stringify({ query: QUERY, variables: { owner, name, number, after } }),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);
    const body = (await res.json()) as CommentsPage;
    if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
    const page = body.data?.repository?.discussion?.comments;
    if (!page) throw new Error(`discussion #${number} not found in ${repo}`);
    comments.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after && comments.length < MAX_COMMENTS);
  return comments.slice(0, MAX_COMMENTS);
}

export function toSeeds(comments: RawComment[], anomalyChar: string | null): Seed[] {
  const marker = anomalyChar ? goldenMarker(anomalyChar) : null;
  return comments
    .filter((c) => !c.isMinimized)
    .map((c) => {
      const body = c.bodyText.trim();
      const golden = marker !== null && body.startsWith(marker);
      const text = Array.from(golden ? body.slice(marker.length).trim() : body).slice(0, SEED_TEXT_MAX).join('');
      return { author: c.author?.login ?? 'ghost', text, createdAt: c.createdAt, golden };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
```

`harvest/harvest.ts`:
- import `fetchComments, toSeeds` from `./guestbook` and `type Seed` from the types;
- add to `HarvestDeps`: `guestbook?: { repo: string; discussionNumber: number } | null;`
- in `harvestAll`, after `const anomaly = findAnomaly(projects);`:

```ts
  let guestbook: Seed[] = [];
  if (deps.guestbook) {
    try {
      const comments = await fetchComments(deps.guestbook.repo, deps.guestbook.discussionNumber, deps.fetchFn, deps.token);
      guestbook = toSeeds(comments, anomaly?.char ?? null);
    } catch (err) {
      warnings.push(`guestbook: comments unavailable (${(err as Error).message})`);
    }
  }
  const extraText = [...(anomaly ? [anomaly.char] : []), ...guestbook.flatMap((s) => [s.text, s.author])];
```

  and use `charset: collectCharset(projects, details, extraText)` and `guestbook` in the returned overview.

`harvest/cli.ts`: import `GUESTBOOK, guestbookEnabled` from `../src/config/guestbook` and pass:

```ts
    guestbook: guestbookEnabled() ? { repo: GUESTBOOK.repo, discussionNumber: GUESTBOOK.discussionNumber as number } : null,
```

`.github/workflows/deploy.yml`: add under `on:` (after `workflow_dispatch:`):

```yaml
  discussion_comment:
    types: [created, edited, deleted]
```

and under the `build` job (after `timeout-minutes: 30`):

```yaml
    permissions:
      contents: read
      discussions: read
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/config src/lib/golden.ts harvest .github/workflows/deploy.yml tests/unit
git commit -m "feat(harvest): read guestbook seeds from GitHub Discussions

Comments become seeds (140 code points, golden marker recognized); a
discussion comment triggers a rebuild."
```

---

### Task 3: SEO, sitemap and llms.txt builders

**Files:**
- Create: `src/lib/seo.ts`, `src/lib/sitemap.ts`, `src/lib/llms.ts`, `tests/unit/lib/seo.test.ts`

**Interfaces:**
- Consumes: `Overview`, `OverviewProject`, `ProjectEntry` (types).
- Produces:
  - `src/lib/seo.ts`: `SITE_URL`, `SITE_TITLE`, `SITE_DESCRIPTION`, `WHAT_IS`, `GITHUB_PROFILE`, `projectPath(id): string`, `projectUrl(id): string`, `projectTitle(entry): string`, `buildStamp(generatedAt): string`, `ogImageUrl(id, stamp): string`, `interface PageMeta { title; description; canonical; ogImage; ogImageAlt; robots?: 'noindex' }`, `homeMeta(o): PageMeta`, `projectMeta(p, o): PageMeta`, `homeJsonLd(o): Record<string, unknown>`, `projectJsonLd(p): Record<string, unknown>`, `jsonLdScript(data: unknown): string`.
  - `src/lib/sitemap.ts`: `sitemapXml(o): string`, `robotsTxt(): string`.
  - `src/lib/llms.ts`: `llmsTxt(o): string`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/lib/seo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Overview, OverviewProject, ProjectEntry } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { llmsTxt } from '../../../src/lib/llms';
import {
  buildStamp, homeJsonLd, homeMeta, jsonLdScript, ogImageUrl, projectJsonLd, projectMeta, projectTitle, SITE_DESCRIPTION, SITE_TITLE,
} from '../../../src/lib/seo';
import { robotsTxt, sitemapXml } from '../../../src/lib/sitemap';

const entry = (over: Partial<ProjectEntry>): ProjectEntry => ({
  id: 'kept', name: 'kept', repo: 'momentmaker/kept', url: 'https://kept.orchurate.com', tagline: 'A calm new tab.', kind: 'extension', zone: 'grove', links: [], ...over,
});
const grown = (e: ProjectEntry): OverviewProject => ({ ...seedlingOverview(e), status: 'grown', languages: ['JavaScript'], license: 'MIT' });

const kept = grown(entry({}));
const vault = grown(entry({ id: 'cep', name: 'cep', repo: 'EveryInc/cep', url: 'https://github.com/EveryInc/cep', kind: 'plugin', zone: 'vault' }));
const ehlo = seedlingOverview(entry({ id: 'ehlo', name: 'ehlo', repo: undefined, url: undefined, tagline: 'Germinating.' }));
const overview: Overview = { generatedAt: '2026-12-13T05:06:07.000Z', charset: [], projects: [kept, ehlo, vault], anomaly: null, guestbook: [] };

describe('page meta', () => {
  it('describes the home page', () => {
    expect(homeMeta(overview)).toEqual({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      canonical: 'https://orchurate.com/',
      ogImage: 'https://orchurate.com/og/home.png?v=202612130506',
      ogImageAlt: 'The orchurate orchard: trees grown from open source code',
    });
  });

  it('describes a project page', () => {
    expect(projectMeta(kept, overview)).toEqual({
      title: 'kept — A calm new tab. · orchurate',
      description: 'A calm new tab.',
      canonical: 'https://orchurate.com/p/kept/',
      ogImage: 'https://orchurate.com/og/kept.png?v=202612130506',
      ogImageAlt: 'kept, grown as a tree from its own code',
    });
    expect(projectTitle(kept.entry)).toBe('kept — A calm new tab. · orchurate');
    expect(buildStamp('2026-12-13T05:06:07.000Z')).toBe('202612130506');
    expect(ogImageUrl('home', 'x')).toBe('https://orchurate.com/og/home.png?v=x');
  });
});

describe('JSON-LD', () => {
  it('lists every project on the home page', () => {
    // #when
    const graph = homeJsonLd(overview)['@graph'] as Array<Record<string, unknown>>;

    // #then
    expect(graph.map((n) => n['@type'])).toEqual(['WebSite', 'Person', 'ItemList']);
    const items = graph[2].itemListElement as Array<Record<string, unknown>>;
    expect(items.map((i) => i.url)).toEqual(['https://orchurate.com/p/kept/', 'https://orchurate.com/p/ehlo/', 'https://orchurate.com/p/cep/']);
  });

  it('types an extension as source code and a browser application', () => {
    expect(projectJsonLd(kept)).toMatchObject({
      '@type': ['SoftwareSourceCode', 'SoftwareApplication'],
      applicationCategory: 'BrowserApplication',
      codeRepository: 'https://github.com/momentmaker/kept',
      programmingLanguage: ['JavaScript'],
      license: 'https://spdx.org/licenses/MIT.html',
      url: 'https://kept.orchurate.com',
      author: { '@type': 'Person', name: 'momentmaker' },
    });
  });

  it('credits vault projects to their owner', () => {
    expect(projectJsonLd(vault)).toMatchObject({ '@type': 'SoftwareSourceCode', author: { '@type': 'Organization', name: 'EveryInc' } });
  });

  it('describes a seedling without a repository', () => {
    // #when
    const ld = projectJsonLd(ehlo);

    // #then
    expect(ld['@type']).toBe('SoftwareApplication');
    expect(ld.codeRepository).toBeUndefined();
    expect(ld.url).toBe('https://orchurate.com/p/ehlo/');
  });

  it('cannot break out of its script tag', () => {
    // #given
    const evil = grown(entry({ tagline: '</script><script>alert(1)</script>' }));

    // #then
    expect(jsonLdScript(projectJsonLd(evil))).not.toContain('</script>');
    expect(JSON.parse(jsonLdScript(projectJsonLd(evil))).description).toBe('</script><script>alert(1)</script>');
  });
});

describe('sitemap and robots', () => {
  it('lists the home page and every project page, nothing hidden', () => {
    // #when
    const xml = sitemapXml(overview);

    // #then
    expect(xml).toContain('<loc>https://orchurate.com/</loc>');
    expect(xml).toContain('<loc>https://orchurate.com/p/ehlo/</loc>');
    expect(xml).toContain('<lastmod>2026-12-13</lastmod>');
    expect(xml).not.toContain('/anomaly/');
    expect(xml).not.toContain('/capture/');
  });

  it('allows everything and points to the sitemap', () => {
    expect(robotsTxt()).toBe('User-agent: *\nAllow: /\n\nSitemap: https://orchurate.com/sitemap.xml\n');
  });
});

describe('llms.txt', () => {
  it('summarizes the site and lists projects with links', () => {
    // #when
    const text = llmsTxt(overview);

    // #then
    expect(text.startsWith('# orchurate\n\n> ')).toBe(true);
    expect(text).toContain('- [kept](https://orchurate.com/p/kept/): A calm new tab. Site: https://kept.orchurate.com. Code: https://github.com/momentmaker/kept');
    expect(text).toContain('- [ehlo](https://orchurate.com/p/ehlo/): Germinating. Coming soon.');
    expect(text.indexOf('## Seed vault')).toBeLessThan(text.indexOf('[cep]'));
    expect(text).not.toContain('/anomaly/');
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/lib/seo.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement**

`src/lib/seo.ts`:

```ts
import type { Overview, OverviewProject, ProjectEntry } from './types';

export const SITE_URL = 'https://orchurate.com';
export const SITE_TITLE = 'orchurate — open source, grown in public';
export const SITE_DESCRIPTION =
  "An orchard of open source projects by momentmaker. Every tree is grown from its project's real code; every pulse is a real commit.";
export const WHAT_IS =
  "orchurate is momentmaker's open source home. Each project appears as a tree grown from its own repository: the branches follow its folders and files, the glowing characters are sampled from its real code, and the amber pulses rising up the trunks are real commits. Every project links to its live site and its source on GitHub.";
export const GITHUB_PROFILE = 'https://github.com/momentmaker';

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogImageAlt: string;
  robots?: 'noindex';
}

export function projectPath(id: string): string {
  return `/p/${id}/`;
}

export function projectUrl(id: string): string {
  return `${SITE_URL}${projectPath(id)}`;
}

export function projectTitle(entry: ProjectEntry): string {
  return `${entry.name} — ${entry.tagline} · orchurate`;
}

export function buildStamp(generatedAt: string): string {
  return generatedAt.replace(/[^0-9]/g, '').slice(0, 12);
}

export function ogImageUrl(id: string, stamp: string): string {
  return `${SITE_URL}/og/${id}.png?v=${stamp}`;
}

export function homeMeta(o: Overview): PageMeta {
  return {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    canonical: `${SITE_URL}/`,
    ogImage: ogImageUrl('home', buildStamp(o.generatedAt)),
    ogImageAlt: 'The orchurate orchard: trees grown from open source code',
  };
}

export function projectMeta(p: OverviewProject, o: Overview): PageMeta {
  return {
    title: projectTitle(p.entry),
    description: p.entry.tagline,
    canonical: projectUrl(p.entry.id),
    ogImage: ogImageUrl(p.entry.id, buildStamp(o.generatedAt)),
    ogImageAlt: `${p.entry.name}, grown as a tree from its own code`,
  };
}

const PERSON = { '@type': 'Person', name: 'momentmaker', url: GITHUB_PROFILE, sameAs: [GITHUB_PROFILE] };

export function homeJsonLd(o: Overview): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'orchurate', url: `${SITE_URL}/`, description: SITE_DESCRIPTION },
      PERSON,
      {
        '@type': 'ItemList',
        itemListElement: o.projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: projectUrl(p.entry.id), name: p.entry.name })),
      },
    ],
  };
}

export function projectJsonLd(p: OverviewProject): Record<string, unknown> {
  const { entry } = p;
  const isApp = entry.kind === 'extension' || entry.kind === 'app' || entry.kind === 'site';
  const type = !entry.repo ? 'SoftwareApplication' : isApp ? ['SoftwareSourceCode', 'SoftwareApplication'] : 'SoftwareSourceCode';
  const owner = entry.repo?.split('/')[0];
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': type,
    name: entry.name,
    description: entry.tagline,
    url: entry.url ?? projectUrl(entry.id),
    mainEntityOfPage: projectUrl(entry.id),
    author: entry.zone === 'vault' && owner ? { '@type': 'Organization', name: owner, url: `https://github.com/${owner}` } : PERSON,
  };
  if (entry.repo) ld.codeRepository = `https://github.com/${entry.repo}`;
  if (p.languages.length) ld.programmingLanguage = p.languages;
  if (p.license) ld.license = `https://spdx.org/licenses/${p.license}.html`;
  if (type !== 'SoftwareSourceCode') ld.applicationCategory = entry.kind === 'extension' ? 'BrowserApplication' : 'WebApplication';
  return ld;
}

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
```

`src/lib/sitemap.ts`:

```ts
import { projectUrl, SITE_URL } from './seo';
import type { Overview } from './types';

export function sitemapXml(o: Overview): string {
  const lastmod = o.generatedAt.slice(0, 10);
  const urls = [`${SITE_URL}/`, ...o.projects.map((p) => projectUrl(p.entry.id))];
  const body = urls.map((loc) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}
```

`src/lib/llms.ts`:

```ts
import { projectUrl, SITE_DESCRIPTION, WHAT_IS } from './seo';
import type { Overview, OverviewProject } from './types';

function line(p: OverviewProject): string {
  const { entry } = p;
  const parts = [`- [${entry.name}](${projectUrl(entry.id)}): ${entry.tagline}`];
  if (entry.url) parts.push(`Site: ${entry.url}.`);
  if (entry.repo) parts.push(`Code: https://github.com/${entry.repo}`);
  if (!entry.url && !entry.repo) parts.push('Coming soon.');
  return parts.join(' ');
}

export function llmsTxt(o: Overview): string {
  const grove = o.projects.filter((p) => p.entry.zone === 'grove').map(line);
  const vault = o.projects.filter((p) => p.entry.zone === 'vault').map(line);
  return [
    '# orchurate',
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    WHAT_IS,
    '',
    '## Projects',
    '',
    ...grove,
    '',
    '## Seed vault',
    '',
    'Open source projects by others that share our vibe.',
    '',
    ...vault,
    '',
  ].join('\n');
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/unit/lib/seo.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/seo.ts src/lib/sitemap.ts src/lib/llms.ts tests/unit/lib/seo.test.ts
git commit -m "feat(seo): page meta, JSON-LD, sitemap, robots and llms.txt builders"
```

---

### Task 4: Shared layout, per-project pages, Share and generated files

**Files:**
- Create: `src/layouts/OrchardLayout.astro`, `src/components/Head.astro`, `src/pages/p/[id].astro`, `src/pages/sitemap.xml.ts`, `src/pages/robots.txt.ts`, `src/pages/llms.txt.ts`, `tests/e2e/seo.spec.ts`
- Modify: `src/pages/index.astro`, `src/components/ProjectPanel.astro`, `src/ui/panels.ts`, `src/orchard/main.ts`, `src/orchard/loader.ts`, `tests/unit/orchard/loader.test.ts`, `src/styles/global.css`

**Interfaces:**
- Consumes: Task 3 builders; v1 page markup.
- Produces:
  - `OrchardLayout` props: `{ overview: Overview; meta: PageMeta; jsonLd: Record<string, unknown>; initialPanel?: string }`.
  - DOM additions: `body[data-initial-panel]`; `button.share[data-share=<url>]` in each panel; `div#orchard-corner.orchard-corner` (empty container later tasks fill); `section#what-is`.
  - Data fetched from `/data/overview.json` and `/data/<id>.json` (absolute).

- [ ] **Step 1: Write the failing tests**

`tests/e2e/seo.spec.ts`:

```ts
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
  await page.goto('/');
  await expect(page.locator('#what-is')).toContainText('What is orchurate?');
});
```

In `tests/unit/orchard/loader.test.ts`, change the expected call to `['/data/kept.json']`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/loader.test.ts; npm run build && npx playwright test tests/e2e/seo.spec.ts --project=webgl`
Expected: FAIL — loader still fetches `data/kept.json`; `/p/kept/` 404; no sitemap.

- [ ] **Step 3: Write the head component**

`src/components/Head.astro`:

```astro
---
import { jsonLdScript, type PageMeta } from '../lib/seo';

interface Props {
  meta: PageMeta;
  jsonLd: Record<string, unknown>;
}

const { meta, jsonLd } = Astro.props;
---

<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{meta.title}</title>
<meta name="description" content={meta.description} />
<link rel="canonical" href={meta.canonical} />
{meta.robots && <meta name="robots" content={meta.robots} />}
<meta name="theme-color" content="#03060c" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="orchurate" />
<meta property="og:title" content={meta.title} />
<meta property="og:description" content={meta.description} />
<meta property="og:url" content={meta.canonical} />
<meta property="og:image" content={meta.ogImage} />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content={meta.ogImageAlt} />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content={meta.title} />
<meta name="twitter:description" content={meta.description} />
<meta name="twitter:image" content={meta.ogImage} />
<script type="application/ld+json" set:html={jsonLdScript(jsonLd)} />
```

- [ ] **Step 4: Move the page into a shared layout**

Create `src/layouts/OrchardLayout.astro` with the full contents of today's `src/pages/index.astro`, changed as follows:

1. Frontmatter becomes:

```astro
---
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import '../styles/global.css';
import Head from '../components/Head.astro';
import ProjectPanel from '../components/ProjectPanel.astro';
import type { PageMeta } from '../lib/seo';
import { WHAT_IS } from '../lib/seo';
import type { Overview } from '../lib/types';

interface Props {
  overview: Overview;
  meta: PageMeta;
  jsonLd: Record<string, unknown>;
  initialPanel?: string;
}

const { overview, meta, jsonLd, initialPanel } = Astro.props;
const { projects } = overview;
const github = (repo?: string) => (repo ? `https://github.com/${repo}` : undefined);
---
```

2. Replace the whole `<head>…</head>` with:

```astro
  <head>
    <Head meta={meta} jsonLd={jsonLd} />
  </head>
```

3. Change the body tag to `<body data-orchard="loading" data-initial-panel={initialPanel}>`.

4. Immediately after the closing `</div>` of `#orchard-track`, add:

```astro
      <div class="orchard-corner" id="orchard-corner"></div>
```

5. Immediately after `<h2 id="projects-heading">All projects</h2>`, add:

```astro
        <section class="what-is" id="what-is">
          <h3>What is orchurate?</h3>
          <p>{WHAT_IS}</p>
        </section>
```

Replace `src/pages/index.astro` with:

```astro
---
import OrchardLayout from '../layouts/OrchardLayout.astro';
import { homeJsonLd, homeMeta } from '../lib/seo';
import { loadOverview } from '../lib/site-data';

const overview = loadOverview();
---

<OrchardLayout overview={overview} meta={homeMeta(overview)} jsonLd={homeJsonLd(overview)} />
```

Create `src/pages/p/[id].astro`:

```astro
---
import OrchardLayout from '../../layouts/OrchardLayout.astro';
import { projectJsonLd, projectMeta } from '../../lib/seo';
import { loadOverview } from '../../lib/site-data';
import type { OverviewProject } from '../../lib/types';

export function getStaticPaths() {
  return loadOverview().projects.map((project) => ({ params: { id: project.entry.id }, props: { project } }));
}

const overview = loadOverview();
const { project } = Astro.props as { project: OverviewProject };
---

<OrchardLayout overview={overview} meta={projectMeta(project, overview)} jsonLd={projectJsonLd(project)} initialPanel={project.entry.id} />
```

- [ ] **Step 5: Add the generated files**

`src/pages/sitemap.xml.ts`:

```ts
import type { APIRoute } from 'astro';
import { loadOverview } from '../lib/site-data';
import { sitemapXml } from '../lib/sitemap';

export const GET: APIRoute = () => new Response(sitemapXml(loadOverview()), { headers: { 'Content-Type': 'application/xml' } });
```

`src/pages/robots.txt.ts`:

```ts
import type { APIRoute } from 'astro';
import { robotsTxt } from '../lib/sitemap';

export const GET: APIRoute = () => new Response(robotsTxt(), { headers: { 'Content-Type': 'text/plain' } });
```

`src/pages/llms.txt.ts`:

```ts
import type { APIRoute } from 'astro';
import { llmsTxt } from '../lib/llms';
import { loadOverview } from '../lib/site-data';

export const GET: APIRoute = () => new Response(llmsTxt(loadOverview()), { headers: { 'Content-Type': 'text/plain' } });
```

- [ ] **Step 6: Share button, initial panel and absolute data paths**

In `src/components/ProjectPanel.astro` add to the frontmatter `import { projectUrl } from '../lib/seo';` and, inside `<p class="panel-links">` after the GitHub link:

```astro
    <button type="button" class="share" data-share={projectUrl(p.entry.id)}>Share</button>
```

In `src/ui/panels.ts`, replace the final `const initial = …` line with:

```ts
  doc.querySelectorAll<HTMLButtonElement>('button[data-share]').forEach((button) =>
    button.addEventListener('click', async () => {
      const url = button.dataset.share ?? '';
      try {
        await win.navigator.clipboard.writeText(url);
        button.textContent = 'Link copied';
      } catch {
        button.textContent = url;
      }
      win.setTimeout(() => {
        button.textContent = 'Share';
      }, 2000);
    }),
  );

  const preset = doc.body.dataset.initialPanel;
  const initial = panelIdFromHash(win.location.hash, ids) ?? (preset && ids.includes(preset) ? preset : null);
```

In `src/orchard/main.ts` change `fetch('data/overview.json')` to `fetch('/data/overview.json')`; in `src/orchard/loader.ts` change `` `data/${id}.json` `` to `` `/data/${id}.json` ``.

Append to `src/styles/global.css`:

```css
.share { all: unset; cursor: pointer; color: var(--dim); border-bottom: 1px dotted var(--dim); }
.share:hover, .share:focus-visible { color: var(--amber); border-color: var(--amber); }
.what-is { margin: 0 0 1.5rem; color: var(--dim); font-size: 0.85rem; line-height: 1.6; }
.what-is h3 { margin: 0 0 0.4rem; color: var(--ink); font-size: 0.95rem; }
```

- [ ] **Step 7: Run everything**

Run: `npx vitest run && npm run build && npx playwright test --workers=2`
Expected: all unit tests pass; all e2e specs pass, including `seo.spec.ts`.

- [ ] **Step 8: Commit**

```bash
git add src tests
git commit -m "feat(site): per-project pages with share links, sitemap, robots and llms.txt

Each project gets /p/<id>/ with its own title, description, share image
and structured data; data files load from absolute paths."
```

---

### Task 5: Logo, favicons and manifest

**Files:**
- Create: `src/lib/logo.ts`, `tests/unit/lib/logo.test.ts`, `scripts/make-icons.ts`, generated `public/logo.svg`, `public/favicon.svg`, `public/icon-32.png`, `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `public/manifest.webmanifest`
- Modify: `package.json` (script `icons`), `src/components/Head.astro`, `src/layouts/OrchardLayout.astro`, `src/styles/global.css`, `tests/e2e/seo.spec.ts`

**Interfaces:**
- Consumes: `seeded` (`src/lib/prng.ts`).
- Produces: `interface LogoDot { x: number; y: number; r: number; fill: string; opacity: number }`, `SMALL_DOTS = 24`, `LARGE_DOTS = 170`, `logoDots(variant: 'large' | 'small'): LogoDot[]`, `logoSvg(variant, options?: { background?: boolean }): string`; static files above.

- [ ] **Step 1: Write the failing tests**

`tests/unit/lib/logo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { LARGE_DOTS, logoDots, logoSvg, SMALL_DOTS } from '../../../src/lib/logo';

describe('logo', () => {
  it('draws the same mark every time', () => {
    expect(logoSvg('large')).toBe(logoSvg('large'));
  });

  it('uses fewer, larger dots for small sizes', () => {
    // #when
    const small = logoDots('small');
    const large = logoDots('large');

    // #then
    expect(small).toHaveLength(SMALL_DOTS);
    expect(large).toHaveLength(LARGE_DOTS);
    expect(Math.min(...small.map((d) => d.r))).toBeGreaterThan(Math.max(...large.map((d) => d.r)));
  });

  it('keeps every dot inside the 64×64 box', () => {
    for (const d of [...logoDots('small'), ...logoDots('large')]) {
      expect(d.x - d.r).toBeGreaterThanOrEqual(0);
      expect(d.x + d.r).toBeLessThanOrEqual(64);
      expect(d.y - d.r).toBeGreaterThanOrEqual(0);
      expect(d.y + d.r).toBeLessThanOrEqual(64);
    }
  });

  it('always has the amber fruit and an optional background', () => {
    expect(logoSvg('small')).toContain('#ffbf47');
    expect(logoSvg('small')).not.toContain('<rect width="64"');
    expect(logoSvg('small', { background: true })).toContain('<rect width="64" height="64" rx="14" fill="#03060c"/>');
  });
});
```

Append to `tests/e2e/seo.spec.ts`:

```ts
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
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/lib/logo.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the mark**

`src/lib/logo.ts`:

```ts
import { seeded } from './prng';

export interface LogoDot {
  x: number;
  y: number;
  r: number;
  fill: string;
  opacity: number;
}

export const SMALL_DOTS = 24;
export const LARGE_DOTS = 170;
const CYAN = '#7df9ff';
const WHITE = '#eafdff';
const AMBER = '#ffbf47';
const BACKGROUND = '#03060c';

export function logoDots(variant: 'large' | 'small'): LogoDot[] {
  const dots: LogoDot[] = [];
  if (variant === 'small') {
    for (let i = 0; i < SMALL_DOTS; i++) {
      const a = (i / SMALL_DOTS) * Math.PI * 2;
      const ring = i % 2 === 0 ? 16 : 9;
      dots.push({ x: 32 + Math.cos(a) * ring, y: 27 + Math.sin(a) * ring * 0.9, r: 3.2, fill: i % 3 === 0 ? WHITE : CYAN, opacity: 1 });
    }
    return dots;
  }
  const rng = seeded('orchurate-logo', variant);
  while (dots.length < LARGE_DOTS) {
    const u = rng() * 2 - 1;
    const v = rng() * 2 - 1;
    const w = rng() * 2 - 1;
    const r2 = u * u + v * v + w * w;
    if (r2 > 1 || r2 < 0.38) continue;
    const depth = (w + 1) / 2;
    dots.push({
      x: 32 + u * 22,
      y: 28 + v * 22,
      r: 0.9 + depth * 1.1,
      fill: depth > 0.7 ? WHITE : CYAN,
      opacity: Math.round((0.5 + depth * 0.5) * 100) / 100,
    });
  }
  return dots;
}

export function logoSvg(variant: 'large' | 'small', options: { background?: boolean } = {}): string {
  const dots = logoDots(variant)
    .map((d) => `<circle cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${d.r.toFixed(2)}" fill="${d.fill}" opacity="${d.opacity}"/>`)
    .join('');
  const background = options.background ? `<rect width="64" height="64" rx="14" fill="${BACKGROUND}"/>` : '';
  const trunk = variant === 'small' ? `<rect x="29.5" y="44" width="5" height="16" fill="${CYAN}"/>` : `<rect x="30.8" y="48" width="2.4" height="12" fill="${CYAN}"/>`;
  const fruit = variant === 'small' ? `<circle cx="45" cy="15" r="6" fill="${AMBER}"/>` : `<circle cx="44" cy="18" r="3.8" fill="${AMBER}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${background}${dots}${trunk}${fruit}</svg>`;
}
```

- [ ] **Step 4: Run the unit tests**

Run: `npx vitest run tests/unit/lib/logo.test.ts`
Expected: PASS.

- [ ] **Step 5: Generate the icons**

`scripts/make-icons.ts`:

```ts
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
```

Run:

```bash
npm pkg set scripts.icons="tsx scripts/make-icons.ts"
npm run icons
```

Expected: `Wrote logo, favicon, 4 PNG icons and the manifest to public/.`

- [ ] **Step 6: Use them**

In `src/components/Head.astro`, after the `theme-color` meta, add:

```astro
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/icon-32.png" sizes="32x32" type="image/png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
```

In `src/layouts/OrchardLayout.astro`, replace `<h1 class="wordmark">orchurate</h1>` with:

```astro
      <h1 class="wordmark"><img class="mark" src="/logo.svg" alt="" width="30" height="30" />orchurate</h1>
```

Append to `src/styles/global.css`:

```css
.wordmark { display: flex; align-items: center; gap: 0.6rem; }
.mark { display: block; }
```

- [ ] **Step 7: Run everything**

Run: `npx vitest run && npm run build && npx playwright test tests/e2e/seo.spec.ts --project=webgl`
Expected: PASS, including "favicons and the manifest resolve".

- [ ] **Step 8: Commit**

```bash
git add src/lib/logo.ts scripts/make-icons.ts package.json public/logo.svg public/favicon.svg public/*.png public/manifest.webmanifest src/components/Head.astro src/layouts/OrchardLayout.astro src/styles/global.css tests
git commit -m "feat(identity): point-cloud tree logo, favicons and web manifest

A simplified drawing keeps the mark legible at 16-32 px."
```

---

### Task 6: Atmosphere decisions (pure)

**Files:**
- Create: `src/orchard/atmosphere.ts`, `tests/unit/orchard/atmosphere.test.ts`

**Interfaces:**
- Consumes: `seasonFor`, `skyFor`, `Season`, `SkyPhase` (`src/orchard/seasons.ts`).
- Produces: `SYNODIC_DAYS = 29.530588`, `REFERENCE_NEW_MOON_MS`, `moonPhase(d: Date): number` (0–1), `moonIllumination(phase: number): number`, `interface MoonState { phase; illumination; visible; azimuthDeg; elevationDeg }`, `moonState(d: Date): MoonState`, `interface Atmosphere { phase: SkyPhase; season: Season; starAlpha; starTint: number; auroraAlpha; auroraColors: [number, number]; forestBrightness; fogColor: number; fogDensity; moon: MoonState }`, `atmosphereFor(d: Date): Atmosphere`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/atmosphere.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { atmosphereFor, moonIllumination, moonPhase, moonState, REFERENCE_NEW_MOON_MS, SYNODIC_DAYS } from '../../../src/orchard/atmosphere';

const at = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month - 1, day, hour, minute);
const DAY_MS = 86_400_000;

describe('moon phase', () => {
  it('is new at the reference and full half a cycle later', () => {
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS))).toBeCloseTo(0, 5);
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS + (SYNODIC_DAYS / 2) * DAY_MS))).toBeCloseTo(0.5, 5);
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS - DAY_MS))).toBeGreaterThan(0.9);
  });

  it('is dark when new and bright when full', () => {
    expect(moonIllumination(0)).toBeCloseTo(0);
    expect(moonIllumination(0.5)).toBeCloseTo(1);
  });
});

describe('moon position', () => {
  it('rises in the east at 17:00, peaks at midnight and sets in the west at 07:00', () => {
    expect(moonState(at(6, 1, 17))).toMatchObject({ visible: true, azimuthDeg: -60 });
    expect(moonState(at(6, 1, 17)).elevationDeg).toBeCloseTo(0);
    expect(moonState(at(6, 1, 0)).elevationDeg).toBeCloseTo(35);
    expect(moonState(at(6, 1, 7))).toMatchObject({ visible: true, azimuthDeg: 60 });
  });

  it('is hidden during the day', () => {
    expect(moonState(at(6, 1, 12)).visible).toBe(false);
    expect(moonState(at(6, 1, 7, 1)).visible).toBe(false);
  });
});

describe('atmosphereFor', () => {
  it.each([
    [at(6, 1, 22), 1, 1, 0.6, 0x1b2a4a],
    [at(6, 1, 12), 0.05, 0.15, 1, 0x8fb3c9],
    [at(6, 1, 6), 0.3, 0.5, 0.8, 0xc98aa6],
    [at(6, 1, 18), 0.3, 0.5, 0.8, 0xd99a52],
  ])('%s → stars %s, aurora %s, forest %s, fog %s', (date, stars, aurora, forest, fog) => {
    // #when
    const a = atmosphereFor(date);

    // #then
    expect(a.starAlpha).toBeCloseTo(stars);
    expect(a.auroraAlpha).toBeCloseTo(aurora);
    expect(a.forestBrightness).toBeCloseTo(forest);
    expect(a.fogColor).toBe(fog);
  });

  it('makes winter stars brighter and colder, capped at 1', () => {
    expect(atmosphereFor(at(1, 10, 6)).starAlpha).toBeCloseTo(0.36);
    expect(atmosphereFor(at(1, 10, 22)).starAlpha).toBe(1);
    expect(atmosphereFor(at(1, 10, 22)).starTint).toBe(0xcfe8ff);
    expect(atmosphereFor(at(6, 1, 22)).starTint).toBe(0xe8eeff);
  });

  it('thickens fog in autumn and winter', () => {
    expect(atmosphereFor(at(6, 1, 22)).fogDensity).toBe(0.25);
    expect(atmosphereFor(at(10, 1, 22)).fogDensity).toBe(0.4);
    expect(atmosphereFor(at(1, 10, 22)).fogDensity).toBe(0.4);
  });

  it('colors the aurora by season', () => {
    expect(atmosphereFor(at(4, 1, 22)).auroraColors).toEqual([0x7df9ff, 0xff8fcb]);
    expect(atmosphereFor(at(7, 1, 22)).auroraColors).toEqual([0xffd27a, 0xffe9b0]);
    expect(atmosphereFor(at(10, 1, 22)).auroraColors).toEqual([0xff5ab4, 0xb388ff]);
    expect(atmosphereFor(at(1, 10, 22)).auroraColors).toEqual([0xbfe6ff, 0xe8f6ff]);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/atmosphere.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`src/orchard/atmosphere.ts`:

```ts
import { seasonFor, skyFor, type Season, type SkyPhase } from './seasons';

export const SYNODIC_DAYS = 29.530588;
export const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;
const MOON_RISE_HOUR = 17;
const MOON_WINDOW_HOURS = 14;

export interface MoonState {
  phase: number;
  illumination: number;
  visible: boolean;
  azimuthDeg: number;
  elevationDeg: number;
}

export interface Atmosphere {
  phase: SkyPhase;
  season: Season;
  starAlpha: number;
  starTint: number;
  auroraAlpha: number;
  auroraColors: [number, number];
  forestBrightness: number;
  fogColor: number;
  fogDensity: number;
  moon: MoonState;
}

const STAR_ALPHA: Record<SkyPhase, number> = { dawn: 0.3, day: 0.05, dusk: 0.3, night: 1 };
const AURORA_ALPHA: Record<SkyPhase, number> = { dawn: 0.5, day: 0.15, dusk: 0.5, night: 1 };
const FOREST_BRIGHTNESS: Record<SkyPhase, number> = { dawn: 0.8, day: 1, dusk: 0.8, night: 0.6 };
const FOG_COLOR: Record<SkyPhase, number> = { dawn: 0xc98aa6, day: 0x8fb3c9, dusk: 0xd99a52, night: 0x1b2a4a };
const AURORA_COLORS: Record<Season, [number, number]> = {
  spring: [0x7df9ff, 0xff8fcb],
  summer: [0xffd27a, 0xffe9b0],
  autumn: [0xff5ab4, 0xb388ff],
  winter: [0xbfe6ff, 0xe8f6ff],
};

export function moonPhase(d: Date): number {
  const days = (d.getTime() - REFERENCE_NEW_MOON_MS) / DAY_MS;
  return (((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS) / SYNODIC_DAYS;
}

export function moonIllumination(phase: number): number {
  return (1 - Math.cos(2 * Math.PI * phase)) / 2;
}

export function moonState(d: Date): MoonState {
  const phase = moonPhase(d);
  const hours = d.getHours() + d.getMinutes() / 60;
  const sinceRise = (hours - MOON_RISE_HOUR + 24) % 24;
  const visible = sinceRise <= MOON_WINDOW_HOURS;
  const progress = Math.min(sinceRise, MOON_WINDOW_HOURS) / MOON_WINDOW_HOURS;
  return {
    phase,
    illumination: moonIllumination(phase),
    visible,
    azimuthDeg: -60 + 120 * progress,
    elevationDeg: 35 * Math.sin(Math.PI * progress),
  };
}

export function atmosphereFor(d: Date): Atmosphere {
  const phase = skyFor(d);
  const season = seasonFor(d);
  const winter = season === 'winter';
  return {
    phase,
    season,
    starAlpha: Math.min(1, STAR_ALPHA[phase] * (winter ? 1.2 : 1)),
    starTint: winter ? 0xcfe8ff : 0xe8eeff,
    auroraAlpha: AURORA_ALPHA[phase],
    auroraColors: AURORA_COLORS[season],
    forestBrightness: FOREST_BRIGHTNESS[phase],
    fogColor: FOG_COLOR[phase],
    fogDensity: season === 'autumn' || winter ? 0.4 : 0.25,
    moon: moonState(d),
  };
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/unit/orchard/atmosphere.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/orchard/atmosphere.ts tests/unit/orchard/atmosphere.test.ts
git commit -m "feat(atmosphere): pure time-of-day, season and moon decisions"
```

---

### Task 7: The layered sky and an extended orchard handle

**Files:**
- Create: `src/orchard/atmosphere-view.ts`, `src/orchard/extras.ts`, `tests/e2e/atmosphere.spec.ts`
- Modify: `src/orchard/scene.ts`, `src/orchard/materials.ts`, `src/orchard/main.ts`

**Interfaces:**
- Consumes: `atmosphereFor` (Task 6); `ViewContext`, `TreeView` (`tree-view.ts`); `createGlyphMaterial`, `createDiscMaterial`.
- Produces:
  - `OrchardHandle` gains: `overview: Overview`, `renderer: THREE.WebGLRenderer`, `camera: THREE.PerspectiveCamera`, `canvasHost: HTMLElement`, `isPhone: boolean`, `reducedMotion: boolean`, `requestRender(): void`, `cameraT(): number`, `density(): number` (the calibrated quality density), `onBeforeRender(cb: (cameraX: number) => void): void` (runs on every rendered frame, including reduced motion), `addClickHandler(fn: (x: number, y: number) => boolean): void` (called with canvas-relative CSS px before tree picking; return `true` to consume the click).
  - Disc material: attribute `aPhase`, uniforms `uAlpha` (default 1), `uTime`, `uTwinkle` (default 0). Glyph material: uniform `uAlpha` (default 1).
  - `createAtmosphereView(scene, ctx, isPhone): AtmosphereView` with `apply(atm: Atmosphere): void`, `follow(cameraX: number): void`, `animate(nowSec: number): void`, `setDensity(density: number): void` (thins stars and forest with the same calibrated density as the trees, spec §8.3).
  - `src/orchard/extras.ts`: `interface ExtrasOptions { now: () => Date; capture?: boolean }`, `attachExtras(handle: OrchardHandle, options: ExtrasOptions): void`.
  - `document.body.dataset.sky` = current sky phase.

- [ ] **Step 1: Write the failing e2e test**

`tests/e2e/atmosphere.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('the sky reports its phase and renders without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-sky', /^(dawn|day|dusk|night)$/);
  await page.waitForTimeout(4_000);
  expect(errors).toEqual([]);
});

test('the sky is drawn with reduced motion too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await expect(page.locator('body')).toHaveAttribute('data-sky', /^(dawn|day|dusk|night)$/);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run build && npx playwright test tests/e2e/atmosphere.spec.ts --project=webgl`
Expected: FAIL — `data-sky` never set.

- [ ] **Step 3: Extend the materials**

In `src/orchard/materials.ts`:

- In `GLYPH_FRAGMENT` add `uniform float uAlpha;` to the uniforms and change the alpha line to:

```glsl
    float a = mix(dotA, glyphA, vNear) * vAlpha * uAlpha * (0.22 + 0.18 * vNear + 0.6 * vBoost);
```

  and add `uAlpha: { value: 1 },` to `createGlyphMaterial`'s uniforms.

- Replace `DISC_VERTEX` and `DISC_FRAGMENT` with:

```ts
const DISC_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uScale;
  uniform float uSize;
  varying float vPhase;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vPhase = aPhase;
    gl_PointSize = uSize * aSize * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uSky;
  uniform float uAlpha;
  uniform float uTime;
  uniform float uTwinkle;
  varying float vPhase;
  void main() {
    float twinkle = 1.0 - uTwinkle * 0.5 * (1.0 + sin(uTime * 1.7 + vPhase));
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * uAlpha * twinkle;
    if (a < 0.02) discard;
    gl_FragColor = vec4(uColor * uSky, a);
    #include <colorspace_fragment>
  }
`;
```

  and in `createDiscMaterial` add uniforms `uAlpha: { value: 1 }, uTime: { value: 0 }, uTwinkle: { value: 0 },`.

- [ ] **Step 4: Extend the orchard handle**

In `src/orchard/scene.ts`:

1. Change the `OrchardHandle` interface to:

```ts
export interface OrchardHandle {
  overview: Overview;
  views: TreeView[];
  scene: THREE.Scene;
  ctx: ViewContext;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  canvasHost: HTMLElement;
  isPhone: boolean;
  reducedMotion: boolean;
  requestRender(): void;
  cameraT(): number;
  density(): number;
  onFrame(cb: (nowSec: number, dt: number, visible: Set<number>) => void): void;
  onBeforeRender(cb: (cameraX: number) => void): void;
  onViewReplaced(cb: (oldView: TreeView, newView: TreeView) => void): void;
  addClickHandler(fn: (x: number, y: number) => boolean): void;
}
```

2. After `const replacedCallbacks: …` add:

```ts
  const beforeRenderCallbacks: Array<(cameraX: number) => void> = [];
  const clickHandlers: Array<(x: number, y: number) => boolean> = [];
```

3. In `frame`, replace

```ts
    updateTags(canvasHost.clientWidth, canvasHost.clientHeight);
    renderer.render(scene, camera);
```

with

```ts
    beforeRenderCallbacks.forEach((cb) => cb(camera.position.x));
    updateTags(canvasHost.clientWidth, canvasHost.clientHeight);
    renderer.render(scene, camera);
```

4. Replace the canvas `click` listener with:

```ts
  canvas.addEventListener('click', (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const handler of clickHandlers) if (handler(x, y)) return;
    const id = hitTest(x, y, candidates(rect.width, rect.height));
    if (id) window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id } }));
  });
```

5. Replace the returned object with:

```ts
  return {
    overview,
    views,
    scene,
    ctx,
    renderer,
    camera,
    canvasHost,
    isPhone,
    reducedMotion,
    requestRender,
    cameraT: () => cam.t,
    density: () => quality.density(),
    onFrame: (cb) => frameCallbacks.push(cb),
    onBeforeRender: (cb) => beforeRenderCallbacks.push(cb),
    onViewReplaced: (cb) => replacedCallbacks.push(cb),
    addClickHandler: (fn) => clickHandlers.push(fn),
  };
```

- [ ] **Step 5: Build the sky layers**

`src/orchard/atmosphere-view.ts`:

```ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Atmosphere } from './atmosphere';
import { createDiscMaterial, createGlyphMaterial } from './materials';
import { mixColor, SEASON_STYLE } from './seasons';
import type { ViewContext } from './tree-view';

export interface AtmosphereView {
  apply(atm: Atmosphere): void;
  follow(cameraX: number): void;
  animate(nowSec: number): void;
  setDensity(density: number): void;
}

interface Layer {
  group: THREE.Group;
  factor: number;
}

const STAR_GLYPHS = ['+', '*', '·', ':', "'"];
const AURORA_GLYPHS = ['0', '1', '|', ':', '.'];
const STAR_RADIUS = 180;
const MOON_DISTANCE = 170;
const MOON_RADIUS = 6;
const MOON_POINTS = 400;
const AURORA_Z = -120;
const FOREST_TREES = 40;
const FOREST_COLOR = 0x5fb7d6;
const FOG_Z = -85;
const FAR = 1000;

function makePoints(positions: number[], attributes: Record<string, number[]>, material: THREE.ShaderMaterial): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  for (const [name, values] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function farGlyphMaterial(ctx: ViewContext, color: number, size: number): THREE.ShaderMaterial {
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: color, near: color, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  material.uniforms.uGlyphDistance.value = FAR;
  material.uniforms.uSize.value = size;
  return material;
}

export function createAtmosphereView(scene: THREE.Scene, ctx: ViewContext, isPhone: boolean): AtmosphereView {
  const rng = seeded('atmosphere');
  const layers: Layer[] = [];
  const addLayer = (factor: number): THREE.Group => {
    const group = new THREE.Group();
    scene.add(group);
    layers.push({ group, factor });
    return group;
  };

  const starDots = createDiscMaterial({ color: 0xe8eeff, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  starDots.uniforms.uTwinkle.value = 1;
  const starGlyphs = farGlyphMaterial(ctx, 0xe8eeff, 2.6);
  const dots = { pos: [] as number[], size: [] as number[], phase: [] as number[] };
  const glyphs = { pos: [] as number[], glyph: [] as number[], alpha: [] as number[], boost: [] as number[] };
  for (let i = 0; i < (isPhone ? 600 : 1500); i++) {
    const theta = rng() * Math.PI * 2;
    const y = 0.08 + rng() * 0.92;
    const r = Math.sqrt(1 - y * y);
    const p = [Math.cos(theta) * r * STAR_RADIUS, y * STAR_RADIUS * 0.6 + 4, -Math.abs(Math.sin(theta)) * r * STAR_RADIUS - 20];
    if (rng() < 0.06) {
      glyphs.pos.push(...p);
      glyphs.glyph.push(ctx.atlas.indexOf(STAR_GLYPHS[Math.floor(rng() * STAR_GLYPHS.length)]));
      glyphs.alpha.push(1);
      glyphs.boost.push(0);
    } else {
      dots.pos.push(...p);
      dots.size.push(0.5 + rng() * 1.2);
      dots.phase.push(rng() * Math.PI * 2);
    }
  }
  const starPoints = makePoints(dots.pos, { aSize: dots.size, aPhase: dots.phase }, starDots);
  addLayer(0.02).add(starPoints, makePoints(glyphs.pos, { aGlyph: glyphs.glyph, aAlpha: glyphs.alpha, aBoost: glyphs.boost }, starGlyphs));

  const moonHolder = new THREE.Group();
  addLayer(0.02).add(moonHolder);
  const moonLit = createDiscMaterial({ color: 0xf2f7ff, size: 1.2, uScale: ctx.uScale, uSky: ctx.uSky });
  const moonDark = createDiscMaterial({ color: 0x7f9cc4, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  moonDark.uniforms.uAlpha.value = 0.25;
  let moonShown = -1;
  const buildMoon = (phase: number, illumination: number): void => {
    moonHolder.children.slice().forEach((child) => {
      moonHolder.remove(child);
      (child as THREE.Points).geometry.dispose();
    });
    const lit: number[] = [];
    const dark: number[] = [];
    const direction = phase < 0.5 ? 1 : -1;
    const r2 = seeded('moon');
    for (let i = 0; i < MOON_POINTS; i++) {
      const a = r2() * Math.PI * 2;
      const rr = MOON_RADIUS * Math.sqrt(r2());
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      const terminator = (1 - 2 * illumination) * Math.sqrt(Math.max(0, 1 - (y / MOON_RADIUS) ** 2));
      ((x / MOON_RADIUS) * direction > terminator ? lit : dark).push(x, y, 0);
    }
    moonHolder.add(
      makePoints(lit, { aSize: Array(lit.length / 3).fill(1) }, moonLit),
      makePoints(dark, { aSize: Array(dark.length / 3).fill(1) }, moonDark),
    );
    moonShown = phase;
  };

  const auroraDrift = new THREE.Group();
  addLayer(0.33).add(auroraDrift);
  const auroraMaterials = [farGlyphMaterial(ctx, 0x7df9ff, 2.0), farGlyphMaterial(ctx, 0xff8fcb, 2.0)];
  auroraMaterials.forEach((material, band) => {
    const pos: number[] = [];
    const glyph: number[] = [];
    const alpha: number[] = [];
    for (let i = 0; i < 70; i++) {
      const x = -160 + i * 4.6;
      const baseY = (band ? 55 : 40) + Math.sin(i * 0.22 + band) * 8;
      const length = 6 + Math.round(3 * Math.sin(i * 0.4 + band * 2));
      for (let j = 0; j < length; j++) {
        pos.push(x, baseY - j * 2.2, AURORA_Z - band * 6);
        glyph.push(ctx.atlas.indexOf(AURORA_GLYPHS[Math.floor(rng() * AURORA_GLYPHS.length)]));
        alpha.push(1 - j / length);
      }
    }
    auroraDrift.add(makePoints(pos, { aGlyph: glyph, aAlpha: alpha, aBoost: Array(glyph.length).fill(0) }, material));
  });

  const forestMaterial = createDiscMaterial({ color: FOREST_COLOR, size: 0.6, uScale: ctx.uScale, uSky: ctx.uSky });
  const forest = { pos: [] as number[], size: [] as number[] };
  const perTree = isPhone ? 60 : 150;
  for (let k = 0; k < FOREST_TREES; k++) {
    const tx = -220 + k * 11 + (rng() - 0.5) * 6;
    const tz = -90 - rng() * 40;
    const h = 6 + rng() * 8;
    for (let c = 0; c < perTree; c++) {
      const trunk = c < perTree * 0.12;
      if (trunk) {
        forest.pos.push(tx, rng() * h * 0.45, tz);
      } else {
        const u = rng() * 2 - 1;
        const v = rng() * 2 - 1;
        const w = rng() * 2 - 1;
        if (u * u + v * v + w * w > 1) continue;
        forest.pos.push(tx + u * h * 0.3, h * 0.65 + v * h * 0.35, tz + w * h * 0.3);
      }
      forest.size.push(0.6 + rng() * 0.6);
    }
  }
  const forestPoints = makePoints(forest.pos, { aSize: forest.size }, forestMaterial);
  addLayer(0.66).add(forestPoints);
  const thinnable = [starPoints, forestPoints].map((points) => ({ points, count: points.geometry.attributes.position.count }));

  const fogMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x1b2a4a) }, uDensity: { value: 0.25 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uDensity; varying vec2 vUv;
      void main() { float a = uDensity * pow(1.0 - abs(vUv.y * 2.0 - 1.0), 1.5); gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(900, 36), fogMaterial);
  fog.position.set(0, 10, FOG_Z);
  addLayer(0.66).add(fog);

  return {
    apply(atm: Atmosphere): void {
      starDots.uniforms.uAlpha.value = atm.starAlpha;
      starDots.uniforms.uColor.value.set(atm.starTint);
      starGlyphs.uniforms.uAlpha.value = atm.starAlpha;
      starGlyphs.uniforms.uFarColor.value.set(atm.starTint);
      starGlyphs.uniforms.uNearColor.value.set(atm.starTint);
      auroraMaterials.forEach((material, i) => {
        material.uniforms.uFarColor.value.set(atm.auroraColors[i]);
        material.uniforms.uNearColor.value.set(atm.auroraColors[i]);
        material.uniforms.uAlpha.value = atm.auroraAlpha * 0.6;
      });
      const style = SEASON_STYLE[atm.season];
      forestMaterial.uniforms.uColor.value.set(mixColor(FOREST_COLOR, style.tint, style.mix));
      forestMaterial.uniforms.uAlpha.value = 0.35 * atm.forestBrightness;
      fogMaterial.uniforms.uColor.value.set(atm.fogColor);
      fogMaterial.uniforms.uDensity.value = atm.fogDensity;
      moonHolder.visible = atm.moon.visible;
      if (atm.moon.visible) {
        const az = (atm.moon.azimuthDeg * Math.PI) / 180;
        const el = (atm.moon.elevationDeg * Math.PI) / 180;
        moonHolder.position.set(Math.sin(az) * MOON_DISTANCE, Math.sin(el) * MOON_DISTANCE * 0.6 + 8, -Math.cos(az) * MOON_DISTANCE);
        if (Math.abs(atm.moon.phase - moonShown) > 0.005) buildMoon(atm.moon.phase, atm.moon.illumination);
      }
    },
    follow(cameraX: number): void {
      for (const layer of layers) layer.group.position.x = cameraX * (1 - layer.factor);
    },
    animate(nowSec: number): void {
      starDots.uniforms.uTime.value = nowSec;
      auroraDrift.position.x = Math.sin(nowSec * 0.05) * 6;
    },
    setDensity(density: number): void {
      for (const { points, count } of thinnable) points.geometry.setDrawRange(0, Math.max(1, Math.floor(count * density)));
    },
  };
}
```

- [ ] **Step 6: Attach it**

`src/orchard/extras.ts`:

```ts
import { atmosphereFor } from './atmosphere';
import { createAtmosphereView } from './atmosphere-view';
import type { OrchardHandle } from './scene';

export interface ExtrasOptions {
  now: () => Date;
  capture?: boolean;
}

const RECHECK_MS = 60_000;

function attachAtmosphere(handle: OrchardHandle, now: () => Date): void {
  const view = createAtmosphereView(handle.scene, handle.ctx, handle.isPhone);
  const update = (): void => {
    const atm = atmosphereFor(now());
    view.apply(atm);
    document.body.dataset.sky = atm.phase;
    handle.requestRender();
  };
  update();
  window.setInterval(update, RECHECK_MS);
  let density = 1;
  handle.onBeforeRender((cameraX) => {
    view.follow(cameraX);
    if (handle.density() !== density) {
      density = handle.density();
      view.setDensity(density);
    }
  });
  handle.onFrame((nowSec) => view.animate(nowSec));
}

export function attachExtras(handle: OrchardHandle, options: ExtrasOptions): void {
  attachAtmosphere(handle, options.now);
}
```

In `src/orchard/main.ts`, after `attachLife(handle);` add:

```ts
    const { attachExtras } = await import('./extras');
    attachExtras(handle, { now: () => new Date() });
```

- [ ] **Step 7: Run everything and look at it**

Run: `npx vitest run && npm run build && npm run check:size && npx playwright test --workers=2`
Expected: all pass, including `atmosphere.spec.ts`; size budgets OK.

Run `npm run preview`, open the site and confirm by eye: stars and (at night) the moon, faint aurora ribbons, a dim forest along the horizon with a fog band, all shifting at different speeds as you scroll.

- [ ] **Step 8: Commit**

```bash
git add src/orchard tests/e2e/atmosphere.spec.ts
git commit -m "feat(atmosphere): stars, real moon phase, aurora, distant forest and fog

Each layer follows the visitor's clock and season and moves at its own
parallax speed."
```

---

### Task 8: Wallpaper capture ("Capture scan")

**Files:**
- Create: `src/orchard/capture.ts`, `src/ui/capture-menu.ts`, `src/ui/anomaly-store.ts`, `tests/unit/orchard/capture.test.ts`, `tests/unit/ui/anomaly-store.test.ts`, `tests/e2e/capture.spec.ts`
- Modify: `src/layouts/OrchardLayout.astro`, `src/styles/global.css`, `src/orchard/extras.ts`

**Interfaces:**
- Consumes: `OrchardHandle` (Task 7), `seasonFor`.
- Produces:
  - `src/orchard/capture.ts`: `type CaptureChoice = 'screen' | 'desktop5k' | 'phone' | 'golden'`, `interface CaptureSize { width; height; capped: boolean }`, `captureSize(choice, viewport: { width: number; height: number }, dpr: number, maxSize: number): CaptureSize`, `interface ScreenPoint { x: number; y: number; depth: number; char: string }`, `asciiGrid(points: ScreenPoint[], cols?: number, rows?: number): string[]`, `asciiDocument(lines: string[], stamp: string): string`, `captureStamp(date: Date, season: string): string`, `captureFilename(date: Date, label: string | null, ext: string): string`, `GOLD = 0xfff1a8`, `maxRenderSize(renderer): number`, `renderPng(handle, size, opts: { golden: boolean; stamp: string }): Promise<Blob>`, `asciiFromScene(handle): string[]`, `downloadBlob(blob: Blob, filename: string): void`.
  - `src/ui/anomaly-store.ts`: `ANOMALY_KEY = 'orchurate.anomaly'`, `anomalyFoundAt(storage?): string | null`, `markAnomalyFound(date: Date, storage?): void`.
  - `src/ui/capture-menu.ts`: `initCaptureMenu(handle: OrchardHandle, now: () => Date, doc?: Document): void`.
  - Markup: `#capture-button`, `#capture-menu` with `button[data-capture="screen|desktop5k|phone|text|golden"]` (golden carries `data-anomaly-unlock hidden`), `#capture-status`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/capture.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { asciiDocument, asciiGrid, captureFilename, captureSize, captureStamp } from '../../../src/orchard/capture';

describe('captureSize', () => {
  it('uses the window size times pixel density for "screen"', () => {
    expect(captureSize('screen', { width: 1440, height: 900 }, 2, 16384)).toEqual({ width: 2880, height: 1800, capped: false });
  });

  it('uses fixed sizes for 5K and phone', () => {
    expect(captureSize('desktop5k', { width: 1, height: 1 }, 1, 16384)).toEqual({ width: 5120, height: 2880, capped: false });
    expect(captureSize('phone', { width: 1, height: 1 }, 1, 16384)).toEqual({ width: 1290, height: 2796, capped: false });
  });

  it('caps to the GPU limit and keeps the aspect ratio', () => {
    // #when
    const size = captureSize('desktop5k', { width: 1, height: 1 }, 1, 4096);

    // #then
    expect(size).toEqual({ width: 4096, height: 2304, capped: true });
    expect(size.width / size.height).toBeCloseTo(5120 / 2880, 2);
  });
});

describe('ASCII export', () => {
  it('places glyphs on a grid; the nearest wins', () => {
    // #given
    const points = [
      { x: 0, y: 0, depth: 0.5, char: 'a' },
      { x: 0.001, y: 0.001, depth: 0.2, char: 'b' },
      { x: 0.99, y: 0.99, depth: 0.3, char: 'z' },
    ];

    // #when
    const lines = asciiGrid(points, 4, 2);

    // #then
    expect(lines).toEqual(['b', '   z']);
  });

  it('writes a stamped document', () => {
    expect(asciiDocument(['ab'], '2026-12-13 · autumn')).toBe('orchurate · 2026-12-13 · autumn\nab\n');
  });
});

describe('names and stamps', () => {
  const date = new Date(2026, 11, 13, 22, 5);
  it('stamps the date and season', () => {
    expect(captureStamp(date, 'autumn')).toBe('2026-12-13 · autumn');
  });
  it('names downloads by date and size', () => {
    expect(captureFilename(date, '5k', 'png')).toBe('orchurate-2026-12-13-5k.png');
    expect(captureFilename(date, null, 'txt')).toBe('orchurate-2026-12-13.txt');
  });
});
```

`tests/unit/ui/anomaly-store.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ANOMALY_KEY, anomalyFoundAt, markAnomalyFound } from '../../../src/ui/anomaly-store';

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

describe('anomaly store', () => {
  it('remembers when the Anomaly was found', () => {
    // #given
    const storage = memory();

    // #when
    markAnomalyFound(new Date('2026-12-13T00:00:00Z'), storage);

    // #then
    expect(storage.getItem(ANOMALY_KEY)).toBe('2026-12-13T00:00:00.000Z');
    expect(anomalyFoundAt(storage)).toBe('2026-12-13T00:00:00.000Z');
  });

  it('survives storage that throws', () => {
    // #given
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as Storage;

    // #then
    expect(anomalyFoundAt(broken)).toBeNull();
    expect(() => markAnomalyFound(new Date(), broken)).not.toThrow();
  });
});
```

`tests/e2e/capture.spec.ts`:

```ts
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
  await expect(page.locator('[data-capture="golden"]')).toBeHidden();
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/capture.test.ts tests/unit/ui/anomaly-store.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement the store and capture logic**

`src/ui/anomaly-store.ts`:

```ts
export const ANOMALY_KEY = 'orchurate.anomaly';

export function anomalyFoundAt(storage: Pick<Storage, 'getItem'> = localStorage): string | null {
  try {
    return storage.getItem(ANOMALY_KEY);
  } catch {
    return null;
  }
}

export function markAnomalyFound(date: Date, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(ANOMALY_KEY, date.toISOString());
  } catch (err) {
    console.warn('orchurate: could not remember the Anomaly; the unlock lasts for this visit only', err);
  }
}
```

`src/orchard/capture.ts`:

```ts
import * as THREE from 'three';
import type { OrchardHandle } from './scene';

export type CaptureChoice = 'screen' | 'desktop5k' | 'phone' | 'golden';

export interface CaptureSize {
  width: number;
  height: number;
  capped: boolean;
}

export interface ScreenPoint {
  x: number;
  y: number;
  depth: number;
  char: string;
}

export const GOLD = 0xfff1a8;
const GOLD_NEAR = 0xfffbe0;
const ASCII_COLS = 160;
const ASCII_ROWS = 60;

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function captureSize(choice: CaptureChoice, viewport: { width: number; height: number }, dpr: number, maxSize: number): CaptureSize {
  const base =
    choice === 'desktop5k'
      ? { width: 5120, height: 2880 }
      : choice === 'phone'
        ? { width: 1290, height: 2796 }
        : { width: Math.round(viewport.width * dpr), height: Math.round(viewport.height * dpr) };
  const scale = Math.min(1, maxSize / Math.max(base.width, base.height));
  return { width: Math.max(1, Math.floor(base.width * scale)), height: Math.max(1, Math.floor(base.height * scale)), capped: scale < 1 };
}

export function asciiGrid(points: ScreenPoint[], cols = ASCII_COLS, rows = ASCII_ROWS): string[] {
  const chars: string[][] = Array.from({ length: rows }, () => Array<string>(cols).fill(' '));
  const depth: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(Infinity));
  for (const p of points) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.x * cols)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor(p.y * rows)));
    if (p.depth < depth[r][c]) {
      depth[r][c] = p.depth;
      chars[r][c] = p.char;
    }
  }
  return chars.map((row) => row.join('').trimEnd());
}

export function asciiDocument(lines: string[], stamp: string): string {
  return `orchurate · ${stamp}\n${lines.join('\n')}\n`;
}

export function captureStamp(date: Date, season: string): string {
  return `${isoDay(date)} · ${season}`;
}

export function captureFilename(date: Date, label: string | null, ext: string): string {
  return `orchurate-${isoDay(date)}${label ? `-${label}` : ''}.${ext}`;
}

export function maxRenderSize(renderer: THREE.WebGLRenderer): number {
  const gl = renderer.getContext();
  return Math.min(renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number);
}

function paintGold(scene: THREE.Scene): () => void {
  const saved: Array<{ material: THREE.ShaderMaterial; far: THREE.Color; near: THREE.Color }> = [];
  scene.traverse((object) => {
    const material = (object as THREE.Points).material as THREE.ShaderMaterial | undefined;
    if (!material || !(material instanceof THREE.ShaderMaterial) || !material.uniforms.uFarColor) return;
    saved.push({ material, far: material.uniforms.uFarColor.value.clone(), near: material.uniforms.uNearColor.value.clone() });
    material.uniforms.uFarColor.value.set(GOLD);
    material.uniforms.uNearColor.value.set(GOLD_NEAR);
  });
  return () => {
    for (const s of saved) {
      s.material.uniforms.uFarColor.value.copy(s.far);
      s.material.uniforms.uNearColor.value.copy(s.near);
    }
  };
}

async function pixelsToPng(pixels: Uint8Array, size: CaptureSize, stamp: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable for capture');
  const image = g.createImageData(size.width, size.height);
  const rowBytes = size.width * 4;
  for (let y = 0; y < size.height; y++) {
    image.data.set(pixels.subarray((size.height - 1 - y) * rowBytes, (size.height - y) * rowBytes), y * rowBytes);
  }
  g.putImageData(image, 0, 0);
  const fontPx = Math.max(12, Math.round(size.height * 0.018));
  g.font = `${fontPx}px "JetBrains Mono", ui-monospace, monospace`;
  g.fillStyle = 'rgba(207, 239, 255, 0.75)';
  g.textAlign = 'right';
  g.textBaseline = 'bottom';
  g.fillText(`orchurate · ${stamp}`, size.width - fontPx, size.height - fontPx);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'));
}

export async function renderPng(handle: OrchardHandle, size: CaptureSize, opts: { golden: boolean; stamp: string }): Promise<Blob> {
  const { renderer, camera, scene, ctx } = handle;
  const target = new THREE.WebGLRenderTarget(size.width, size.height);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const previous = { aspect: camera.aspect, scale: ctx.uScale.value };
  const restoreColors = opts.golden ? paintGold(scene) : () => undefined;
  camera.aspect = size.width / size.height;
  camera.updateProjectionMatrix();
  ctx.uScale.value = size.height * 0.5;
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    const pixels = new Uint8Array(size.width * size.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size.width, size.height, pixels);
    return await pixelsToPng(pixels, size, opts.stamp);
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    restoreColors();
    camera.aspect = previous.aspect;
    camera.updateProjectionMatrix();
    ctx.uScale.value = previous.scale;
    handle.requestRender();
  }
}

export function asciiFromScene(handle: OrchardHandle): string[] {
  const v = new THREE.Vector3();
  const points: ScreenPoint[] = [];
  for (const view of handle.views) {
    const pos = view.built.glyphPositions;
    const n = Math.min(view.glyphCount, view.points.geometry.drawRange.count);
    for (let i = 0; i < n; i++) {
      const char = view.chars[i];
      if (!char || /\s/.test(char)) continue;
      v.set(pos[i * 3] + view.group.position.x, pos[i * 3 + 1], pos[i * 3 + 2] + view.group.position.z).project(handle.camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      points.push({ x: (v.x + 1) / 2, y: (1 - v.y) / 2, depth: v.z, char });
    }
  }
  return asciiGrid(points);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
```

- [ ] **Step 4: Run the unit tests**

Run: `npx vitest run tests/unit/orchard/capture.test.ts tests/unit/ui/anomaly-store.test.ts`
Expected: PASS.

- [ ] **Step 5: Add the menu**

In `src/layouts/OrchardLayout.astro`, replace `<div class="orchard-corner" id="orchard-corner"></div>` with:

```astro
      <div class="orchard-corner" id="orchard-corner">
        <div class="capture">
          <button type="button" id="capture-button" class="corner-button" aria-expanded="false" aria-controls="capture-menu">Capture scan</button>
          <div id="capture-menu" class="capture-menu" hidden>
            <button type="button" data-capture="screen">This screen</button>
            <button type="button" data-capture="desktop5k">Desktop 5K</button>
            <button type="button" data-capture="phone">Phone</button>
            <button type="button" data-capture="text">Plain text</button>
            <button type="button" data-capture="golden" data-anomaly-unlock hidden>Golden ✦</button>
            <p class="capture-status" id="capture-status" aria-live="polite"></p>
          </div>
        </div>
      </div>
```

`src/ui/capture-menu.ts`:

```ts
import { asciiDocument, asciiFromScene, captureFilename, captureSize, captureStamp, downloadBlob, maxRenderSize, renderPng, type CaptureChoice } from '../orchard/capture';
import type { OrchardHandle } from '../orchard/scene';
import { seasonFor } from '../orchard/seasons';

const LABELS: Record<CaptureChoice, string> = { screen: 'screen', desktop5k: '5k', phone: 'phone', golden: 'golden' };

export function initCaptureMenu(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const button = doc.getElementById('capture-button');
  const menu = doc.getElementById('capture-menu');
  const status = doc.getElementById('capture-status');
  if (!button || !menu || !status) return;

  button.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });

  menu.querySelectorAll<HTMLButtonElement>('button[data-capture]').forEach((item) =>
    item.addEventListener('click', async () => {
      const choice = item.dataset.capture as CaptureChoice | 'text';
      const date = now();
      const stamp = captureStamp(date, seasonFor(date));
      status.textContent = 'Rendering…';
      try {
        if (choice === 'text') {
          downloadBlob(new Blob([asciiDocument(asciiFromScene(handle), stamp)], { type: 'text/plain' }), captureFilename(date, null, 'txt'));
          status.textContent = 'Saved plain text.';
          return;
        }
        const size = captureSize(choice, { width: window.innerWidth, height: window.innerHeight }, window.devicePixelRatio || 1, maxRenderSize(handle.renderer));
        const blob = await renderPng(handle, size, { golden: choice === 'golden', stamp: choice === 'golden' ? `${stamp} · found the Anomaly` : stamp });
        downloadBlob(blob, captureFilename(date, LABELS[choice], 'png'));
        status.textContent = size.capped ? `Rendered at ${size.width}×${size.height} (your graphics card's limit).` : `Saved ${size.width}×${size.height}.`;
      } catch (err) {
        console.error('orchurate: capture failed', err);
        status.textContent = 'Capture failed. Try a smaller size.';
      }
    }),
  );
}
```

In `src/orchard/extras.ts` add `import { initCaptureMenu } from '../ui/capture-menu';` and, in `attachExtras` after `attachAtmosphere(...)`:

```ts
  if (options.capture) return;
  initCaptureMenu(handle, options.now);
```

Append to `src/styles/global.css`:

```css
.orchard-corner { position: fixed; z-index: 22; left: 1.5rem; bottom: 1.2rem; display: flex; gap: 0.6rem; align-items: flex-end; font-size: 0.75rem; }
body:not([data-orchard='running']):not([data-orchard='frozen']) .orchard-corner { display: none; }
.corner-button { all: unset; cursor: pointer; padding: 0.35rem 0.6rem; border: 1px solid var(--line); border-radius: 4px; background: var(--panel); color: var(--ink); }
.corner-button:hover, .corner-button:focus-visible { border-color: var(--amber); color: var(--amber); }
.capture { position: relative; }
.capture-menu { position: absolute; bottom: calc(100% + 0.4rem); left: 0; display: grid; gap: 0.3rem; min-width: 14rem; padding: 0.5rem; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); }
.capture-menu[hidden] { display: none; }
.capture-menu button { all: unset; cursor: pointer; padding: 0.25rem 0.4rem; color: var(--ink); }
.capture-menu button:hover, .capture-menu button:focus-visible { color: var(--amber); }
.capture-menu button[hidden] { display: none; }
.capture-status { margin: 0.2rem 0 0; color: var(--dim); }
@media (max-width: 720px) { .orchard-corner { bottom: auto; top: 9rem; } .capture-menu { bottom: auto; top: calc(100% + 0.4rem); } }
```

- [ ] **Step 6: Run everything**

Run: `npx vitest run && npm run build && npx playwright test --workers=2`
Expected: all pass, including `capture.spec.ts`.

- [ ] **Step 7: Commit**

```bash
git add src/orchard/capture.ts src/orchard/extras.ts src/ui/capture-menu.ts src/ui/anomaly-store.ts src/layouts/OrchardLayout.astro src/styles/global.css tests
git commit -m "feat(extras): Capture scan wallpapers (screen, 5K, phone) and ASCII export

Sizes are capped to the GPU limit with the aspect ratio kept."
```

---

### Task 9: Share images from a capture mode of the real orchard

**Files:**
- Create: `src/orchard/capture-mode.ts`, `src/pages/capture.astro`, `scripts/png.ts`, `scripts/capture-og.ts`, `tests/unit/orchard/capture-mode.test.ts`, `tests/unit/scripts/png.test.ts`, `tests/e2e/capture-mode.spec.ts`
- Modify: `src/orchard/camera.ts`, `tests/unit/orchard/camera.test.ts`, `src/orchard/scene.ts`, `src/orchard/life.ts`, `scripts/budgets.ts`, `scripts/check-size.ts`, `tests/unit/scripts/budgets.test.ts`, `package.json`, `.github/workflows/deploy.yml`

**Interfaces:**
- Consumes: `createOrchard`, `attachLife`, `attachExtras`, `SITE_DESCRIPTION`.
- Produces:
  - `cameraPose(t, positions, sway, distanceScale = 1)`: camera z offset `CAMERA_DISTANCE × distanceScale`, height `CAMERA_HEIGHT + (distanceScale − 1) × 2`.
  - `OrchardOptions` gains `fixedTarget?: number`, `distanceScale?: number`, `onDetailLoaded?: (index: number) => void`.
  - `attachLife(handle, options?: { now: () => Date })`.
  - `src/orchard/capture-mode.ts`: `HOME_DISTANCE_SCALE = 2.2`, `interface CaptureFraming { index: number; distanceScale: number; needsDetail: boolean; projectIndex: number | null }`, `captureTime(now: Date): Date` (22:00 local), `captureFraming(id: string, overview: Overview): CaptureFraming`, `startCapture(): Promise<void>` (sets `body.dataset.captureReady = 'true'`).
  - `scripts/png.ts`: `pngSize(buf: Uint8Array): { width: number; height: number }`.
  - `scripts/budgets.ts`: `SizedFile` gains `bytes: number`; `OG_BUDGET = 600 * 1024`.
  - npm script `capture:og`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/capture-mode.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { captureFraming, captureTime, HOME_DISTANCE_SCALE } from '../../../src/orchard/capture-mode';

const project = (id: string, hasDetail: boolean) => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app' as const, zone: 'grove' as const, links: [] }),
  hasDetail,
});
const overview: Overview = { generatedAt: '', charset: [], projects: [project('a', true), project('b', false), project('c', true)], anomaly: null, guestbook: [] };

describe('capture mode', () => {
  it('always captures at 22:00 on the same day', () => {
    // #when
    const t = captureTime(new Date(2026, 11, 13, 9, 30));

    // #then
    expect([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()]).toEqual([2026, 11, 13, 22, 0]);
  });

  it('frames a project close up and waits for its detail', () => {
    expect(captureFraming('c', overview)).toEqual({ index: 2, distanceScale: 1, needsDetail: true, projectIndex: 2 });
    expect(captureFraming('b', overview).needsDetail).toBe(false);
  });

  it('frames the whole orchard for home and unknown ids', () => {
    expect(captureFraming('home', overview)).toEqual({ index: 1, distanceScale: HOME_DISTANCE_SCALE, needsDetail: false, projectIndex: null });
    expect(captureFraming('nope', overview).projectIndex).toBeNull();
  });
});
```

`tests/unit/scripts/png.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { pngSize } from '../../../scripts/png';

describe('pngSize', () => {
  it('reads width and height from the IHDR chunk', () => {
    // #given
    const header = new Uint8Array(24);
    header.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(header.buffer).setUint32(16, 1200);
    new DataView(header.buffer).setUint32(20, 630);

    // #then
    expect(pngSize(header)).toEqual({ width: 1200, height: 630 });
  });

  it('rejects files that are not PNGs', () => {
    expect(() => pngSize(new Uint8Array(24))).toThrow('not a PNG');
  });
});
```

In `tests/unit/orchard/camera.test.ts` add:

```ts
  it('pulls back and up for wide shots', () => {
    expect(cameraPose(1, positions, 0, 2).position).toEqual([10, CAMERA_HEIGHT + 2, 2 + CAMERA_DISTANCE * 2]);
  });
```

In `tests/unit/scripts/budgets.test.ts`: add `bytes: 0` to every existing `SizedFile` literal, import `OG_BUDGET`, and add:

```ts
  it('limits share images by file size', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/og/home.png', gzBytes: 1, bytes: OG_BUDGET },
      { path: 'dist/og/kept.png', gzBytes: 1, bytes: OG_BUDGET + 1 },
    ]);

    // #then
    expect(problems).toEqual(['dist/og/kept.png is 600.0 KB, over the 600.0 KB budget']);
  });
```

`tests/e2e/capture-mode.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1200, height: 630 } });

test('frames a project and signals when it is ready', async ({ page }) => {
  // #when
  await page.goto('/capture/?id=kept');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });
  await expect(page.locator('#og-name')).toHaveText('kept');
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
});

test('frames the whole orchard for the home image', async ({ page }) => {
  await page.goto('/capture/?id=home');
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });
  await expect(page.locator('#og-name')).toHaveText('orchurate');
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run`
Expected: FAIL — `capture-mode`, `png`, `OG_BUDGET` missing; camera wide-shot test fails.

- [ ] **Step 3: Implement the pure parts**

In `src/orchard/camera.ts` replace `cameraPose` with:

```ts
export function cameraPose(
  t: number,
  positions: { x: number; z: number }[],
  sway: number,
  distanceScale = 1,
): { position: V3; lookAt: V3 } {
  const p = pointOnPath(t, positions);
  return {
    position: [p.x + Math.sin(sway) * 1.5, CAMERA_HEIGHT + (distanceScale - 1) * 2, p.z + CAMERA_DISTANCE * distanceScale],
    lookAt: [p.x, LOOK_HEIGHT, p.z],
  };
}
```

`scripts/png.ts`:

```ts
const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function pngSize(buf: Uint8Array): { width: number; height: number } {
  if (buf.length < 24 || SIGNATURE.some((b, i) => buf[i] !== b)) throw new Error('not a PNG');
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
```

In `scripts/budgets.ts`: add `bytes: number;` to `SizedFile`, add `export const OG_BUDGET = 600 * 1024;`, and before `return problems;` add:

```ts
  for (const f of files.filter((x) => x.path.includes('/og/') && x.path.endsWith('.png'))) {
    if (f.bytes > OG_BUDGET) problems.push(`${f.path} is ${kb(f.bytes)}, over the ${kb(OG_BUDGET)} budget`);
  }
```

In `scripts/check-size.ts`, replace the `files` computation with:

```ts
const files: SizedFile[] = walk('dist')
  .map((p) => p.split('\\').join('/'))
  .filter((p) => p.endsWith('.js') || (p.includes('/data/') && p.endsWith('.json')) || (p.includes('/og/') && p.endsWith('.png')))
  .map((path) => {
    const body = readFileSync(path);
    return { path, gzBytes: gzipSync(body).length, bytes: body.length };
  });
```

`src/orchard/capture-mode.ts`:

```ts
import type { Overview } from '../lib/types';

export const HOME_DISTANCE_SCALE = 2.2;

export interface CaptureFraming {
  index: number;
  distanceScale: number;
  needsDetail: boolean;
  projectIndex: number | null;
}

export function captureTime(now: Date): Date {
  const d = new Date(now);
  d.setHours(22, 0, 0, 0);
  return d;
}

export function captureFraming(id: string, overview: Overview): CaptureFraming {
  const i = overview.projects.findIndex((p) => p.entry.id === id);
  if (i < 0) {
    return { index: Math.max(0, (overview.projects.length - 1) / 2), distanceScale: HOME_DISTANCE_SCALE, needsDetail: false, projectIndex: null };
  }
  return { index: i, distanceScale: 1, needsDetail: overview.projects[i].hasDetail, projectIndex: i };
}

function required(doc: Document, id: string): HTMLElement {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`capture page is missing #${id}`);
  return el;
}

export async function startCapture(doc: Document = document, win: Window = window): Promise<void> {
  const body = doc.body;
  const id = new URLSearchParams(win.location.search).get('id') ?? 'home';
  const res = await fetch('/data/overview.json');
  if (!res.ok) throw new Error(`overview.json answered ${res.status}`);
  const overview = (await res.json()) as Overview;
  const framing = captureFraming(id, overview);
  if (framing.projectIndex !== null) {
    const entry = overview.projects[framing.projectIndex].entry;
    required(doc, 'og-name').textContent = entry.name;
    required(doc, 'og-tagline').textContent = entry.tagline;
    required(doc, 'og-kind').textContent = entry.zone === 'vault' ? `${entry.kind} · seed vault` : entry.kind;
  }
  const at = captureTime(new Date());
  const markReady = (): void => {
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
      body.dataset.captureReady = 'true';
    }));
  };
  const [{ createOrchard }, { attachLife }, { attachExtras }] = await Promise.all([import('./scene'), import('./life'), import('./extras')]);
  const handle = await createOrchard({
    canvasHost: required(doc, 'canvas-host'),
    track: required(doc, 'orchard-track'),
    tagHost: required(doc, 'tags'),
    overview,
    reducedMotion: true,
    fixedTarget: framing.index,
    distanceScale: framing.distanceScale,
    onState: (state) => {
      body.dataset.orchard = state;
    },
    onDetailLoaded: (index) => {
      if (index === framing.index) markReady();
    },
  });
  attachLife(handle, { now: () => at });
  attachExtras(handle, { now: () => at, capture: true });
  handle.requestRender();
  if (!framing.needsDetail) markReady();
}
```

- [ ] **Step 4: Wire the scene, life and page**

In `src/orchard/scene.ts`:
- add to `OrchardOptions`:

```ts
  fixedTarget?: number;
  distanceScale?: number;
  onDetailLoaded?: (index: number) => void;
```

- change `currentTarget` to:

```ts
  const currentTarget = () =>
    opts.fixedTarget ?? indexForScroll(window.scrollY, count, trackTop(), track.offsetHeight, window.innerHeight);
```

- in `frame`, change the pose line to `const pose = cameraPose(cam.t, layout.positions, sway, opts.distanceScale ?? 1);`
- in `upgrade`, right after `views[i] = next;` add `opts.onDetailLoaded?.(i);`

In `src/orchard/life.ts` change the signature and the season call:

```ts
export function attachLife(handle: OrchardHandle, options: { now: () => Date } = { now: () => new Date() }): void {
  const sap = createSapView(handle.scene, handle.ctx);
  const seasons = createSeasonView(handle.scene, handle.ctx);
  seasons.apply(options.now(), handle.views);
```

`src/pages/capture.astro`:

```astro
---
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import '../styles/global.css';
import { SITE_DESCRIPTION } from '../lib/seo';
---

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="robots" content="noindex" />
    <title>capture · orchurate</title>
    <style>
      .og-card {
        position: fixed; left: 48px; bottom: 48px; display: flex; gap: 24px; align-items: center; max-width: 760px;
        padding: 28px 32px; border: 1px solid rgba(125, 249, 255, 0.25); border-radius: 12px; background: rgba(3, 6, 12, 0.72);
      }
      .og-kind { margin: 0 0 6px; color: #5b7d8f; font-size: 16px; letter-spacing: 0.2em; text-transform: uppercase; }
      .og-name { margin: 0; color: #7df9ff; font-size: 56px; letter-spacing: 0.04em; }
      .og-tagline { margin: 8px 0 0; color: #cfefff; font-size: 22px; line-height: 1.35; }
    </style>
  </head>
  <body data-orchard="loading">
    <div class="orchard-track" id="orchard-track">
      <div class="orchard" id="orchard">
        <div class="canvas-host" id="canvas-host" aria-hidden="true"></div>
        <nav class="tags" id="tags" hidden></nav>
      </div>
    </div>
    <div class="og-card" id="og-card">
      <img src="/logo.svg" alt="" width="88" height="88" />
      <div>
        <p class="og-kind" id="og-kind"></p>
        <h1 class="og-name" id="og-name">orchurate</h1>
        <p class="og-tagline" id="og-tagline">{SITE_DESCRIPTION}</p>
      </div>
    </div>
    <script>
      import { startCapture } from '../orchard/capture-mode';

      startCapture().catch((err: unknown) => {
        console.error('capture failed', err);
        document.body.dataset.captureError = String(err);
      });
    </script>
  </body>
</html>
```

- [ ] **Step 5: The CI capture script**

`scripts/capture-og.ts`:

```ts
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
  await page.waitForSelector('body[data-capture-ready="true"]', { timeout: 60_000 });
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
```

```bash
npm pkg set scripts.capture:og="tsx scripts/capture-og.ts"
```

In `.github/workflows/deploy.yml` replace

```yaml
      - run: npm run build
      - name: Size budgets
        run: npm run check:size
      - run: npx playwright install --with-deps chromium
```

with

```yaml
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - name: Capture share images
        run: npm run capture:og
      - name: Size budgets
        run: npm run check:size
```

- [ ] **Step 6: Run everything, including a real capture**

Run: `npx vitest run && npm run build && npm run capture:og && npm run check:size && npx playwright test --workers=2`
Expected: unit tests pass; the share-image summary lists `home` and all 8 projects as `captured`; size budgets OK; all e2e pass, including `capture-mode.spec.ts`. Open `dist/og/kept.png` and `dist/og/home.png` and check them by eye.

- [ ] **Step 7: Commit**

```bash
git add src/orchard src/pages/capture.astro scripts tests package.json .github/workflows/deploy.yml
git commit -m "feat(seo): share images captured from the real orchard in CI

A failed project capture falls back to the home image; a failed home
capture fails the build."
```

---

### Task 10: The Anomaly

**Files:**
- Create: `src/orchard/anomaly.ts`, `src/ui/anomaly-ui.ts`, `src/components/AnomalyPanel.astro`, `src/pages/anomaly.astro`, `tests/unit/orchard/anomaly.test.ts`, `tests/e2e/anomaly.spec.ts`
- Modify: `src/orchard/seasons.ts`, `src/orchard/capture.ts`, `src/orchard/tree-view.ts`, `src/orchard/scene.ts`, `src/orchard/extras.ts`, `src/layouts/OrchardLayout.astro`, `src/styles/global.css`

**Interfaces:**
- Consumes: `Overview.anomaly` (Task 1), `goldenMarker` (Task 2), `guestbookEnabled` (Task 2), `markAnomalyFound`/`anomalyFoundAt` (Task 8), `OrchardHandle.addClickHandler`/`cameraT` (Task 7).
- Produces:
  - `PALETTE.gold = 0xfff1a8`; `capture.ts` `GOLD` becomes `PALETTE.gold`.
  - `tree-view.ts`: `interface TreeViewOptions { anomaly?: { glyphIndex: number; char: string } | null; files?: string[] }`; `createTreeView(project, glyphs, commits, ctx, options?: TreeViewOptions)`; `TreeView` gains `files: string[]`, `language: string | null`, `anomalyPosition: V3 | null`.
  - `src/orchard/anomaly.ts`: `ANOMALY_RADIUS_PX = 10`, `anomalyHit(pointer: { x: number; y: number }, projected: { x: number; y: number; visible: boolean }, treeIndex: number, cameraT: number): boolean`.
  - `src/ui/anomaly-ui.ts`: `revealAnomalyUnlocks(doc?): void`, `initAnomalyUnlocks(doc?): void`.
  - Window event `orchard:anomaly`. Dialog `#anomaly-panel`. Footer link `a[href="/anomaly/"][data-anomaly-unlock]`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/anomaly.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ANOMALY_RADIUS_PX, anomalyHit } from '../../../src/orchard/anomaly';

const projected = { x: 100, y: 100, visible: true };

describe('anomalyHit', () => {
  it('hits within the radius when the camera is at the tree', () => {
    expect(anomalyHit({ x: 100 + ANOMALY_RADIUS_PX, y: 100 }, projected, 3, 3)).toBe(true);
  });

  it('misses outside the radius', () => {
    expect(anomalyHit({ x: 100 + ANOMALY_RADIUS_PX + 1, y: 100 }, projected, 3, 3)).toBe(false);
  });

  it('only counts when the camera is within one tree', () => {
    expect(anomalyHit({ x: 100, y: 100 }, projected, 3, 1.9)).toBe(false);
    expect(anomalyHit({ x: 100, y: 100 }, projected, 3, 2)).toBe(true);
  });

  it('ignores a glyph behind the camera', () => {
    expect(anomalyHit({ x: 100, y: 100 }, { ...projected, visible: false }, 3, 3)).toBe(false);
  });
});
```

`tests/e2e/anomaly.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('the unlocks stay hidden until the Anomaly is found', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/anomaly/"]')).toBeHidden();
});

test.describe('after finding the Anomaly', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orchurate.anomaly', '2026-12-13T00:00:00.000Z'));
  });

  test('the lore link and golden wallpaper are unlocked', async ({ page }) => {
    // #when
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
    await page.locator('#capture-button').click();

    // #then
    await expect(page.locator('footer a[href="/anomaly/"]')).toBeVisible();
    await expect(page.locator('[data-capture="golden"]')).toBeVisible();
  });
});

test('the lore page is hidden from search', async ({ page }) => {
  await page.goto('/anomaly/');
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  await expect(page.locator('h1')).toContainText('Anomaly');
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/anomaly.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement hit-testing, gold and the golden glyph**

`src/orchard/anomaly.ts`:

```ts
export const ANOMALY_RADIUS_PX = 10;

export function anomalyHit(
  pointer: { x: number; y: number },
  projected: { x: number; y: number; visible: boolean },
  treeIndex: number,
  cameraT: number,
): boolean {
  return (
    projected.visible &&
    Math.abs(treeIndex - cameraT) <= 1 &&
    Math.hypot(pointer.x - projected.x, pointer.y - projected.y) <= ANOMALY_RADIUS_PX
  );
}
```

In `src/orchard/seasons.ts` add `gold: 0xfff1a8,` to `PALETTE`. In `src/orchard/capture.ts` replace `export const GOLD = 0xfff1a8;` with `export const GOLD = PALETTE.gold;` and add `import { PALETTE } from './seasons';`.

In `src/orchard/tree-view.ts`:
- add `import type { V3 } from './camera';`
- add after `ViewContext`:

```ts
export interface TreeViewOptions {
  anomaly?: { glyphIndex: number; char: string } | null;
  files?: string[];
}
```

- add to `TreeView`: `files: string[];`, `language: string | null;`, `anomalyPosition: V3 | null;`
- add the helper above `createTreeView`:

```ts
const ANOMALY_SIZE = 1.3;

function createAnomalyGlyph(position: V3, char: string, ctx: ViewContext): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute([ctx.atlas.indexOf(char)], 1));
  geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute([0], 1));
  geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute([1], 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.gold, near: PALETTE.gold, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  material.uniforms.uSize.value *= ANOMALY_SIZE;
  return new THREE.Points(geometry, material);
}
```

- change the signature to `export function createTreeView(project: OverviewProject, glyphs: GlyphSet, commits: CommitRecord[], ctx: ViewContext, options: TreeViewOptions = {}): TreeView {`
- right after `if (fruit) group.add(fruit);` add:

```ts
  let anomalyPosition: V3 | null = null;
  if (!seedling && options.anomaly && options.anomaly.glyphIndex < n) {
    const i = options.anomaly.glyphIndex;
    (geometry.attributes.aAlpha.array as Float32Array)[i] = 0;
    anomalyPosition = [built.glyphPositions[i * 3], built.glyphPositions[i * 3 + 1], built.glyphPositions[i * 3 + 2]];
    group.add(createAnomalyGlyph(anomalyPosition, options.anomaly.char, ctx));
  }
```

- in the returned object add `files: options.files ?? [], language: project.languages[0] ?? null, anomalyPosition,`.

In `src/orchard/scene.ts` (import `type OverviewProject` from `../lib/types`):
- after `const layout = …` add:

```ts
  const anomalyFor = (p: OverviewProject) =>
    overview.anomaly && overview.anomaly.projectId === p.entry.id ? { glyphIndex: overview.anomaly.glyphIndex, char: overview.anomaly.char } : null;
```

- change the initial creation to `createTreeView(p, p.glyphs, p.commits, ctx, { anomaly: anomalyFor(p) })`
- change the detail creation in `upgrade` to `createTreeView(project, detail.glyphs, detail.commits, ctx, { anomaly: anomalyFor(project), files: detail.files })`

- [ ] **Step 4: Reveal, remember and celebrate**

`src/ui/anomaly-ui.ts`:

```ts
import { anomalyFoundAt } from './anomaly-store';

export function revealAnomalyUnlocks(doc: Document = document): void {
  doc.querySelectorAll<HTMLElement>('[data-anomaly-unlock]').forEach((el) => {
    el.hidden = false;
  });
}

export function initAnomalyUnlocks(doc: Document = document): void {
  if (anomalyFoundAt()) revealAnomalyUnlocks(doc);
}
```

In `src/orchard/extras.ts` add:

```ts
import * as THREE from 'three';
import { markAnomalyFound } from '../ui/anomaly-store';
import { revealAnomalyUnlocks } from '../ui/anomaly-ui';
import { anomalyHit } from './anomaly';
```

```ts
function attachAnomaly(handle: OrchardHandle): void {
  const anomaly = handle.overview.anomaly;
  if (!anomaly) return;
  const index = handle.overview.projects.findIndex((p) => p.entry.id === anomaly.projectId);
  if (index < 0) return;
  const v = new THREE.Vector3();
  handle.addClickHandler((x, y) => {
    const view = handle.views[index];
    const local = view.anomalyPosition;
    if (!local) return false;
    v.set(local[0] + view.group.position.x, local[1], local[2] + view.group.position.z).project(handle.camera);
    const rect = handle.renderer.domElement.getBoundingClientRect();
    const projected = { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, visible: v.z < 1 };
    if (!anomalyHit({ x, y }, projected, index, handle.cameraT())) return false;
    markAnomalyFound(new Date());
    revealAnomalyUnlocks(document);
    window.dispatchEvent(new CustomEvent('orchard:anomaly'));
    document.querySelector<HTMLDialogElement>('#anomaly-panel')?.showModal();
    return true;
  });
}
```

and in `attachExtras`, after `initCaptureMenu(...)`, call `attachAnomaly(handle);`.

`src/components/AnomalyPanel.astro`:

```astro
---
import { guestbookEnabled } from '../config/guestbook';
import { goldenMarker } from '../lib/golden';
import type { Anomaly } from '../lib/types';

interface Props {
  anomaly: Anomaly;
  projectName: string;
}

const { anomaly, projectName } = Astro.props;
---

<dialog class="panel anomaly" id="anomaly-panel" aria-labelledby="anomaly-title">
  <form method="dialog"><button class="close" aria-label="Close">×</button></form>
  <p class="panel-kind">✦ the anomaly</p>
  <h2 id="anomaly-title">You found the Anomaly</h2>
  <p>
    This golden <code>{anomaly.char}</code> is the first character of {projectName}'s very first commit, made {anomaly.date.slice(0, 10)}:
    <q>{anomaly.message}</q>
  </p>
  <ul class="unlocks">
    <li>A golden wallpaper is now in <strong>Capture scan</strong>.</li>
    {
      guestbookEnabled() && (
        <li>
          Plant a golden seed: begin your guestbook message with <code>{goldenMarker(anomaly.char)}</code>.
          <button type="button" class="share" data-plant>Plant a seed</button>
        </li>
      )
    }
    <li><a href="/anomaly/">Read the story of the Anomaly →</a></li>
  </ul>
</dialog>
```

In `src/layouts/OrchardLayout.astro`:
- import `AnomalyPanel from '../components/AnomalyPanel.astro';`
- after `{projects.map((p) => <ProjectPanel project={p} />)}` add:

```astro
    {
      overview.anomaly && (
        <AnomalyPanel
          anomaly={overview.anomaly}
          projectName={projects.find((p) => p.entry.id === overview.anomaly?.projectId)?.entry.name ?? overview.anomaly.projectId}
        />
      )
    }
```

- in the footer, after the "How this works" paragraph, add `<p><a href="/anomaly/" data-anomaly-unlock hidden>✦ The Anomaly</a></p>`
- in the client `<script>`, add `import { initAnomalyUnlocks } from '../ui/anomaly-ui';` and call `initAnomalyUnlocks();` before `void startOrchard();`.

`src/pages/anomaly.astro`:

```astro
---
import '@fontsource/jetbrains-mono/400.css';
import '../styles/global.css';
import Head from '../components/Head.astro';
import { buildStamp, ogImageUrl, SITE_URL } from '../lib/seo';
import { loadOverview } from '../lib/site-data';

const overview = loadOverview();
const anomaly = overview.anomaly;
const project = overview.projects.find((p) => p.entry.id === anomaly?.projectId);
const meta = {
  title: 'The Anomaly · orchurate',
  description: 'The one golden character hidden in the orchurate orchard.',
  canonical: `${SITE_URL}/anomaly/`,
  ogImage: ogImageUrl('home', buildStamp(overview.generatedAt)),
  ogImageAlt: 'The orchurate orchard',
  robots: 'noindex' as const,
};
---

<!doctype html>
<html lang="en">
  <head>
    <Head meta={meta} jsonLd={{ '@context': 'https://schema.org', '@type': 'WebPage', name: 'The Anomaly' }} />
  </head>
  <body data-orchard="loading">
    <main class="plain-list lore">
      <p><a href="/">← back to the orchard</a></p>
      <h1>✦ The Anomaly</h1>
      {
        anomaly ? (
          <>
            <p>
              Somewhere among tens of thousands of glowing characters, exactly one is gold: <code>{anomaly.char}</code>. It is the first
              character of the very first commit across every project in the orchard — {project?.entry.name ?? anomaly.projectId}, on{' '}
              {anomaly.date.slice(0, 10)}:
            </p>
            <blockquote>{anomaly.message}</blockquote>
          </>
        ) : (
          <p>The Anomaly is resting this build.</p>
        )
      }
      <p>
        orchurate grows every project from its own code. The trees change as the code changes, so the oldest beginning of all of it
        deserved a mark: one character, one color, hidden in plain sight. If you found it, you looked closely. Thank you.
      </p>
    </main>
  </body>
</html>
```

Append to `src/styles/global.css`:

```css
.unlocks { padding-left: 1.1rem; line-height: 1.7; }
.anomaly h2 { color: #fff1a8; }
.lore h1 { color: #fff1a8; }
.lore blockquote { margin: 1rem 0; padding-left: 1rem; border-left: 2px solid #fff1a8; color: var(--ink); }
```

- [ ] **Step 5: Run everything**

Run: `npx vitest run && npm run build && npx playwright test --workers=2`
Expected: all pass, including `anomaly.spec.ts`; `sitemap.xml` still excludes `/anomaly/` (Task 3 test).

- [ ] **Step 6: Find it yourself**

Run `npm run preview`, walk to the Anomaly's tree (its id is in `public/data/overview.json` under `anomaly.projectId`), zoom by scrolling until glyphs are legible, and click the gold character. Expected: the Anomaly panel opens; Capture scan now offers "Golden ✦"; the footer shows "✦ The Anomaly".

- [ ] **Step 7: Commit**

```bash
git add src tests
git commit -m "feat(extras): the Anomaly — one golden character with unlocks and a lore page"
```

---

### Task 11: Guestbook panel (giscus) and plain-list seeds

**Files:**
- Create: `src/ui/guestbook.ts`, `src/components/GuestbookPanel.astro`, `public/giscus-theme.css`, `tests/unit/ui/guestbook.test.ts`, `tests/e2e/guestbook.spec.ts`
- Modify: `src/layouts/OrchardLayout.astro`, `src/styles/global.css`

**Interfaces:**
- Consumes: `GUESTBOOK`, `guestbookEnabled`, `discussionUrl` (Task 2); `SITE_URL` (Task 3); `Overview.guestbook`.
- Produces: `GISCUS_SRC = 'https://giscus.app/client.js'`, `giscusAttributes(c: GuestbookConfig, origin: string): Record<string, string>`, `initGuestbook(config: GuestbookConfig, doc?: Document): void`; dialog `#guestbook-panel` with `#giscus-host`; buttons `[data-plant]`; section `#guestbook`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/ui/guestbook.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { giscusAttributes } from '../../../src/ui/guestbook';

describe('giscusAttributes', () => {
  it('pins giscus to the one guestbook thread with our theme', () => {
    expect(
      giscusAttributes({ repo: 'momentmaker/orchurate', repoId: 'R_1', category: 'Seeds', categoryId: 'C_1', discussionNumber: 42 }, 'https://orchurate.com'),
    ).toEqual({
      'data-repo': 'momentmaker/orchurate',
      'data-repo-id': 'R_1',
      'data-category': 'Seeds',
      'data-category-id': 'C_1',
      'data-mapping': 'number',
      'data-term': '42',
      'data-reactions-enabled': '0',
      'data-emit-metadata': '0',
      'data-input-position': 'top',
      'data-theme': 'https://orchurate.com/giscus-theme.css',
      'data-lang': 'en',
      'data-loading': 'lazy',
    });
  });
});
```

`tests/e2e/guestbook.spec.ts`:

```ts
import { expect, test } from '@playwright/test';
import { GUESTBOOK, guestbookEnabled } from '../../src/config/guestbook';

const enabled = guestbookEnabled(GUESTBOOK);

test('with the guestbook switched off, nothing asks visitors to plant', async ({ page }) => {
  test.skip(enabled, 'the guestbook is configured');
  await page.goto('/');
  await expect(page.locator('[data-plant]')).toHaveCount(0);
  await expect(page.locator('#guestbook-panel')).toHaveCount(0);
});

test.describe('when the guestbook is configured', () => {
  test.skip(!enabled, 'not configured yet — Task 16 fills src/config/guestbook.ts');

  test('giscus loads only when the guestbook opens', async ({ page }) => {
    // #given
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('giscus.app')) requests.push(r.url());
    });
    await page.goto('/');
    await page.waitForTimeout(1_500);
    expect(requests).toEqual([]);

    // #when
    await page.locator('#guestbook [data-plant]').click();

    // #then
    await expect(page.locator('#guestbook-panel')).toBeVisible();
    await expect.poll(() => requests.length).toBeGreaterThan(0);
  });

  test('the GitHub link remains when giscus is blocked', async ({ page }) => {
    await page.route('**/giscus.app/**', (route) => route.abort());
    await page.goto('/');
    await page.locator('#guestbook [data-plant]').click();
    await expect(page.locator('#guestbook-panel a[href*="/discussions/"]')).toBeVisible();
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/ui/guestbook.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`src/ui/guestbook.ts`:

```ts
import { guestbookEnabled, type GuestbookConfig } from '../config/guestbook';
import { SITE_URL } from '../lib/seo';

export const GISCUS_SRC = 'https://giscus.app/client.js';

export function giscusAttributes(c: GuestbookConfig, origin: string): Record<string, string> {
  return {
    'data-repo': c.repo,
    'data-repo-id': c.repoId,
    'data-category': c.category,
    'data-category-id': c.categoryId,
    'data-mapping': 'number',
    'data-term': String(c.discussionNumber),
    'data-reactions-enabled': '0',
    'data-emit-metadata': '0',
    'data-input-position': 'top',
    'data-theme': `${origin}/giscus-theme.css`,
    'data-lang': 'en',
    'data-loading': 'lazy',
  };
}

export function initGuestbook(config: GuestbookConfig, doc: Document = document): void {
  const dialog = doc.getElementById('guestbook-panel') as HTMLDialogElement | null;
  const host = doc.getElementById('giscus-host');
  if (!guestbookEnabled(config) || !dialog || !host) return;
  let mounted = false;
  doc.querySelectorAll<HTMLButtonElement>('[data-plant]').forEach((button) =>
    button.addEventListener('click', () => {
      doc.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((open) => {
        if (open !== dialog) open.close();
      });
      if (!dialog.open) dialog.showModal();
      if (mounted) return;
      mounted = true;
      const script = doc.createElement('script');
      script.src = GISCUS_SRC;
      script.async = true;
      script.crossOrigin = 'anonymous';
      for (const [name, value] of Object.entries(giscusAttributes(config, SITE_URL))) script.setAttribute(name, value);
      host.appendChild(script);
    }),
  );
}
```

`src/components/GuestbookPanel.astro`:

```astro
---
import { discussionUrl } from '../config/guestbook';

const url = discussionUrl();
---

<dialog class="panel guestbook-panel" id="guestbook-panel" aria-labelledby="guestbook-title">
  <form method="dialog"><button class="close" aria-label="Close">×</button></form>
  <p class="panel-kind">guestbook</p>
  <h2 id="guestbook-title">Plant a seed</h2>
  <p>Leave a short message. It becomes a seed at the edge of the orchard and grows over the following weeks.</p>
  <div id="giscus-host" class="giscus-host"></div>
  {url && <p><a href={url}>Open the guestbook on GitHub ↗</a></p>}
</dialog>
```

`public/giscus-theme.css`:

```css
@import url('https://giscus.app/themes/transparent_dark.css');

main {
  --color-fg-default: #cfefff;
  --color-fg-muted: #5b7d8f;
  --color-accent-fg: #7df9ff;
  --color-accent-emphasis: #7df9ff;
  --color-border-default: rgba(125, 249, 255, 0.18);
  --color-btn-primary-bg: #ffbf47;
  --color-btn-primary-hover-bg: #ffd27a;
  --color-btn-primary-text: #120c00;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
```

In `src/layouts/OrchardLayout.astro`:
- add imports `import GuestbookPanel from '../components/GuestbookPanel.astro';` and `import { guestbookEnabled } from '../config/guestbook';`, and `const guestbookOn = guestbookEnabled();` in the frontmatter;
- inside `#orchard-corner`, before `<div class="capture">`, add `{guestbookOn && <button type="button" class="corner-button" data-plant>Plant a seed</button>}`
- after the closing `</ul>` of the plain-list cards, add:

```astro
        {
          guestbookOn && (
            <section class="guestbook-list" id="guestbook" aria-labelledby="guestbook-heading">
              <h2 id="guestbook-heading">Guestbook</h2>
              <p><button type="button" class="corner-button" data-plant>Plant a seed</button></p>
              {overview.guestbook.length > 0 && (
                <ul>
                  {overview.guestbook.slice(0, 20).map((seed) => (
                    <li class={seed.golden ? 'golden' : undefined}>
                      <span class="author">@{seed.author}</span> {seed.text}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        }
```

- after the AnomalyPanel block, add `{guestbookOn && <GuestbookPanel />}`
- in the client `<script>`, add `import { initGuestbook } from '../ui/guestbook';` and `import { GUESTBOOK } from '../config/guestbook';`, and call `initGuestbook(GUESTBOOK);` after `initKeys();`.

Append to `src/styles/global.css`:

```css
.guestbook-list { margin-top: 2.5rem; }
.guestbook-list ul { display: grid; gap: 0.5rem; padding: 0; list-style: none; font-size: 0.85rem; }
.guestbook-list .author { color: var(--dim); }
.guestbook-list .golden, .guestbook-list .golden .author { color: #fff1a8; }
.giscus-host { min-height: 12rem; }
```

- [ ] **Step 4: Run everything**

Run: `npx vitest run && npm run build && npx playwright test --workers=2`
Expected: all pass. With the guestbook not yet configured, "nothing asks visitors to plant" runs and passes; the two configured-only tests are reported as skipped.

- [ ] **Step 5: Commit**

```bash
git add src public/giscus-theme.css tests
git commit -m "feat(extras): seed guestbook panel with lazily loaded giscus

Nothing loads from giscus until the guestbook opens; the GitHub link is
always there as a fallback."
```

---

### Task 12: The nursery — seeds that grow

**Files:**
- Create: `src/orchard/nursery.ts`, `src/orchard/nursery-view.ts`, `tests/unit/orchard/nursery.test.ts`
- Modify: `src/orchard/extras.ts`, `src/styles/global.css`

**Interfaces:**
- Consumes: `Seed` (Task 1); `OrchardHandle` (Task 7); `createGlyphMaterial`, `PALETTE`.
- Produces:
  - `src/orchard/nursery.ts`: `NURSERY_MAX = 60`, `SEED_FULL_HEIGHT = 2`, `SEED_TAG_RADIUS_PX = 14`, `seedScale(createdAt: string, now: Date): number`, `seedGlyphCount(text: string): number`, `visibleSeeds(seeds: Seed[]): Seed[]`, `nurseryPositions(count: number): { x: number; z: number }[]`, `nearestSeed(pointer: { x: number; y: number }, projected: Array<{ x: number; y: number; visible: boolean }>, radius?: number): number | null`.
  - `src/orchard/nursery-view.ts`: `interface NurseryView { seeds: Seed[]; centers: V3[] }`, `createNursery(scene, ctx, seeds: Seed[], now: Date): NurseryView`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/nursery.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Seed } from '../../../src/lib/types';
import { NURSERY_MAX, nearestSeed, nurseryPositions, seedGlyphCount, seedScale, visibleSeeds } from '../../../src/orchard/nursery';

const now = new Date('2026-12-29T00:00:00Z');

describe('seed growth', () => {
  it('starts at a quarter and is full grown after four weeks', () => {
    expect(seedScale('2026-12-29T00:00:00Z', now)).toBeCloseTo(0.25);
    expect(seedScale('2026-12-15T00:00:00Z', now)).toBeCloseTo(0.625);
    expect(seedScale('2026-12-01T00:00:00Z', now)).toBe(1);
    expect(seedScale('2025-01-01T00:00:00Z', now)).toBe(1);
  });

  it('never shrinks below a quarter for future dates', () => {
    expect(seedScale('2027-01-05T00:00:00Z', now)).toBeCloseTo(0.25);
  });

  it('uses two glyphs per visible character, clamped to 30–120', () => {
    expect(seedGlyphCount('hi')).toBe(30);
    expect(seedGlyphCount('a'.repeat(40))).toBe(80);
    expect(seedGlyphCount('a b'.repeat(100))).toBe(120);
  });
});

describe('nursery layout', () => {
  it('keeps the newest 60 seeds', () => {
    // #given
    const seeds: Seed[] = Array.from({ length: 70 }, (_, i) => ({ author: `a${i}`, text: 't', createdAt: '', golden: false }));

    // #then
    expect(visibleSeeds(seeds)).toHaveLength(NURSERY_MAX);
    expect(visibleSeeds(seeds)[0].author).toBe('a0');
  });

  it('places seeds inside the bed before the first tree, the same way every time', () => {
    // #when
    const spots = nurseryPositions(60);

    // #then
    expect(spots).toEqual(nurseryPositions(60));
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(-14);
      expect(s.x).toBeLessThanOrEqual(-4);
      expect(s.z).toBeGreaterThanOrEqual(-4);
      expect(s.z).toBeLessThanOrEqual(6);
    }
  });

  it('finds the seed under the pointer', () => {
    // #given
    const projected = [{ x: 10, y: 10, visible: true }, { x: 50, y: 50, visible: true }, { x: 52, y: 50, visible: false }];

    // #then
    expect(nearestSeed({ x: 49, y: 51 }, projected)).toBe(1);
    expect(nearestSeed({ x: 200, y: 200 }, projected)).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/nursery.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the pure logic**

`src/orchard/nursery.ts`:

```ts
import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';

export const NURSERY_MAX = 60;
export const SEED_FULL_HEIGHT = 2;
export const SEED_TAG_RADIUS_PX = 14;
const DAY_MS = 86_400_000;
const GROW_DAYS = 28;
const BED = { minX: -14, maxX: -4, minZ: -4, maxZ: 6 };
const COLS = 10;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function seedScale(createdAt: string, now: Date): number {
  const days = Math.max(0, (now.getTime() - Date.parse(createdAt)) / DAY_MS);
  return 0.25 + 0.75 * Math.min(1, days / GROW_DAYS);
}

export function seedGlyphCount(text: string): number {
  const visible = Array.from(text).filter((c) => !/\s/.test(c)).length;
  return clamp(visible * 2, 30, 120);
}

export function visibleSeeds(seeds: Seed[]): Seed[] {
  return seeds.slice(0, NURSERY_MAX);
}

export function nurseryPositions(count: number): { x: number; z: number }[] {
  const rng = seeded('nursery');
  return Array.from({ length: count }, (_, i) => ({
    x: clamp(BED.minX + 0.5 + (i % COLS) * 1.0 + (rng() - 0.5) * 0.6, BED.minX, BED.maxX),
    z: clamp(BED.minZ + 0.5 + Math.floor(i / COLS) * 1.6 + (rng() - 0.5) * 0.6, BED.minZ, BED.maxZ),
  }));
}

export function nearestSeed(
  pointer: { x: number; y: number },
  projected: Array<{ x: number; y: number; visible: boolean }>,
  radius = SEED_TAG_RADIUS_PX,
): number | null {
  let best: number | null = null;
  let bestDistance = radius;
  projected.forEach((p, i) => {
    if (!p.visible) return;
    const d = Math.hypot(pointer.x - p.x, pointer.y - p.y);
    if (d <= bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}
```

- [ ] **Step 4: Run the unit tests**

Run: `npx vitest run tests/unit/orchard/nursery.test.ts`
Expected: PASS.

- [ ] **Step 5: Draw the seeds and their tags**

`src/orchard/nursery-view.ts`:

```ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';
import type { V3 } from './camera';
import { createGlyphMaterial } from './materials';
import { nurseryPositions, SEED_FULL_HEIGHT, seedGlyphCount, seedScale, visibleSeeds } from './nursery';
import { PALETTE } from './seasons';
import type { ViewContext } from './tree-view';

export interface NurseryView {
  seeds: Seed[];
  centers: V3[];
}

function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

export function createNursery(scene: THREE.Scene, ctx: ViewContext, allSeeds: Seed[], now: Date): NurseryView {
  const seeds = visibleSeeds(allSeeds);
  const spots = nurseryPositions(seeds.length);
  const group = new THREE.Group();
  const centers: V3[] = [];
  const grove = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.grove, near: PALETTE.groveNear, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  const gold = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.gold, near: PALETTE.gold, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  seeds.forEach((seed, i) => {
    const rng = seeded(seed.author, seed.createdAt);
    const letters = Array.from(seed.text).filter((c) => !/\s/.test(c));
    const source = letters.length ? letters : ['·'];
    const count = seedGlyphCount(seed.text);
    const height = SEED_FULL_HEIGHT * seedScale(seed.createdAt, now);
    const { x, z } = spots[i];
    const positions: number[] = [];
    const glyphs: number[] = [];
    for (let k = 0; k < count; k++) {
      const onStem = k < count * 0.3;
      const y = onStem ? (k / (count * 0.3)) * height * 0.6 : height * 0.75 + gauss(rng) * height * 0.18;
      const spread = onStem ? 0.03 : height * 0.22;
      positions.push(x + gauss(rng) * spread, Math.max(0.02, y), z + gauss(rng) * spread);
      glyphs.push(ctx.atlas.indexOf(source[k % source.length]));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
    geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute(Array(count).fill(0), 1));
    geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(Array(count).fill(1), 1));
    group.add(new THREE.Points(geometry, seed.golden ? gold : grove));
    centers.push([x, height * 0.6, z]);
  });
  scene.add(group);
  return { seeds, centers };
}
```

In `src/orchard/extras.ts` add imports `import { createNursery } from './nursery-view';` and `import { nearestSeed } from './nursery';`, then:

```ts
function attachNursery(handle: OrchardHandle, now: () => Date): void {
  if (handle.overview.guestbook.length === 0) return;
  const nursery = createNursery(handle.scene, handle.ctx, handle.overview.guestbook, now());
  const tag = document.createElement('span');
  tag.className = 'tag seed-tag';
  tag.hidden = true;
  handle.canvasHost.parentElement?.appendChild(tag);
  const v = new THREE.Vector3();
  const seedAt = (x: number, y: number): number | null => {
    const rect = handle.renderer.domElement.getBoundingClientRect();
    const projected = nursery.centers.map(([cx, cy, cz]) => {
      v.set(cx, cy, cz).project(handle.camera);
      return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, visible: v.z < 1 };
    });
    const index = nearestSeed({ x, y }, projected);
    if (index === null) {
      tag.hidden = true;
      return null;
    }
    const seed = nursery.seeds[index];
    tag.textContent = `@${seed.author}: ${seed.text}`;
    tag.style.transform = `translate(${Math.round(projected[index].x)}px, ${Math.round(projected[index].y)}px) translate(-50%, -120%)`;
    tag.hidden = false;
    return index;
  };
  handle.addClickHandler((x, y) => seedAt(x, y) !== null);
  handle.renderer.domElement.addEventListener('pointermove', (e) => {
    const rect = handle.renderer.domElement.getBoundingClientRect();
    seedAt(e.clientX - rect.left, e.clientY - rect.top);
  });
  window.addEventListener('scroll', () => {
    tag.hidden = true;
  }, { passive: true });
  handle.requestRender();
}
```

and in `attachExtras` add `attachNursery(handle, options.now);` right after `attachAtmosphere(...)` (so seeds also appear in share images).

Append to `src/styles/global.css`:

```css
.seed-tag { max-width: 22rem; white-space: normal; pointer-events: none; }
```

- [ ] **Step 6: Run everything and look at it**

Run: `npx vitest run && npm run build && npx playwright test --workers=2`
Expected: all pass.

To see seeds before the guestbook is live, temporarily add two seeds to `public/data/overview.json` (`"guestbook":[{"author":"ada","text":"hello orchard","createdAt":"2026-12-01T00:00:00Z","golden":false},{"author":"lin","text":"✦ found it","createdAt":"2026-12-12T00:00:00Z","golden":true}]`), run `npm run build && npm run preview`, and check: two small glyph trees left of the first tree (one gold, one smaller and younger), and hovering one shows `@author: text`. Then run `npm run harvest` to restore the real data.

- [ ] **Step 7: Commit**

```bash
git add src/orchard tests/unit/orchard/nursery.test.ts src/styles/global.css
git commit -m "feat(extras): guestbook seeds grow in a nursery bed before the first tree"
```

---

### Task 13: Sound score (pure)

**Files:**
- Create: `src/sound/score.ts`, `tests/unit/sound/score.test.ts`

**Interfaces:**
- Consumes: `hashString` (`src/lib/prng.ts`), `languageOf` (Task 1), `Season`, `SkyPhase`.
- Produces: `PENTATONIC_C4`, `LANGUAGE_DEGREES`, `MASTER_GAIN = 0.35`, `LEAF_TICKS_PER_SECOND = 6`, `noteFrequency(degree: number): number`, `degreeForLanguage(language: string | null): number | null`, `degreeForPath(path: string): number`, `sapDegree(paths: string[], fallbackLanguage: string | null): number`, `sapGain(size: number): number`, `birdsPerMinute(phase: SkyPhase): number`, `cricketsOn(phase: SkyPhase, season: Season): boolean`, `rustleFrequency(id: string): number`, `interface LeafLimiter { allow(nowMs: number): boolean }`, `createLeafLimiter(maxPerSecond?: number): LeafLimiter`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/sound/score.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  birdsPerMinute, createLeafLimiter, cricketsOn, degreeForPath, noteFrequency, rustleFrequency, sapDegree, sapGain,
} from '../../../src/sound/score';

describe('notes', () => {
  it('walks the C-major pentatonic up through octaves', () => {
    expect(noteFrequency(0)).toBeCloseTo(261.63);
    expect(noteFrequency(4)).toBeCloseTo(440);
    expect(noteFrequency(5)).toBeCloseTo(523.26);
    expect(noteFrequency(7)).toBeCloseTo(659.26);
  });

  it('gives each language its own degree and hashes the rest', () => {
    expect(degreeForPath('src/a.ts')).toBe(0);
    expect(degreeForPath('main.rs')).toBe(2);
    expect(degreeForPath('style.css')).toBe(6);
    const other = degreeForPath('notes.xyz');
    expect(other).toBe(degreeForPath('more/notes.xyz'));
    expect(other).toBeGreaterThanOrEqual(0);
    expect(other).toBeLessThan(10);
  });

  it('plays the most common degree among touched files', () => {
    expect(sapDegree(['a.rs', 'b.rs', 'c.ts'], null)).toBe(2);
    expect(sapDegree(['a.rs', 'c.ts'], null)).toBe(0);
  });

  it('falls back to the project language, then to the root note', () => {
    expect(sapDegree([], 'Python')).toBe(3);
    expect(sapDegree([], null)).toBe(0);
    expect(sapDegree([], 'Elixir')).toBe(0);
  });

  it('plays bigger commits louder within bounds', () => {
    expect(sapGain(0)).toBeCloseTo(0.15);
    expect(sapGain(1)).toBeCloseTo(0.5);
    expect(sapGain(9)).toBeCloseTo(0.5);
  });
});

describe('ambience', () => {
  it('sings at dawn, rarely at dusk, never at night', () => {
    expect([birdsPerMinute('dawn'), birdsPerMinute('day'), birdsPerMinute('dusk'), birdsPerMinute('night')]).toEqual([12, 4, 1, 0]);
  });

  it('plays insects only on summer and autumn nights', () => {
    expect(cricketsOn('night', 'summer')).toBe(true);
    expect(cricketsOn('night', 'autumn')).toBe(true);
    expect(cricketsOn('night', 'winter')).toBe(false);
    expect(cricketsOn('dusk', 'summer')).toBe(false);
  });

  it('gives each tree a stable rustle pitch', () => {
    expect(rustleFrequency('kept')).toBe(rustleFrequency('kept'));
    expect(rustleFrequency('kept')).toBeGreaterThanOrEqual(300);
    expect(rustleFrequency('kept')).toBeLessThan(1200);
  });

  it('allows at most six leaf ticks per second', () => {
    // #given
    const limiter = createLeafLimiter();

    // #when
    const allowed = Array.from({ length: 10 }, (_, i) => limiter.allow(i * 50)).filter(Boolean).length;

    // #then
    expect(allowed).toBe(6);
    expect(limiter.allow(1001)).toBe(true);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/sound/score.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

`src/sound/score.ts`:

```ts
import { languageOf } from '../lib/languages';
import { hashString } from '../lib/prng';
import type { Season, SkyPhase } from '../orchard/seasons';

export const PENTATONIC_C4 = [261.63, 293.66, 329.63, 392.0, 440.0];
export const LANGUAGE_DEGREES: Record<string, number> = {
  TypeScript: 0, JavaScript: 1, Rust: 2, Python: 3, Swift: 4, Go: 5, CSS: 6, HTML: 7, Kotlin: 8,
};
export const MASTER_GAIN = 0.35;
export const LEAF_TICKS_PER_SECOND = 6;
const BIRDS: Record<SkyPhase, number> = { dawn: 12, day: 4, dusk: 1, night: 0 };

export function noteFrequency(degree: number): number {
  const octave = Math.floor(degree / 5);
  return PENTATONIC_C4[((degree % 5) + 5) % 5] * 2 ** octave;
}

export function degreeForLanguage(language: string | null): number | null {
  return language !== null && language in LANGUAGE_DEGREES ? LANGUAGE_DEGREES[language] : null;
}

export function degreeForPath(path: string): number {
  const known = degreeForLanguage(languageOf(path));
  if (known !== null) return known;
  const base = path.split('/').pop() ?? path;
  const dot = base.lastIndexOf('.');
  return hashString(dot > 0 ? base.slice(dot + 1).toLowerCase() : base) % 10;
}

export function sapDegree(paths: string[], fallbackLanguage: string | null): number {
  if (paths.length === 0) return degreeForLanguage(fallbackLanguage) ?? 0;
  const counts = new Map<number, number>();
  for (const path of paths) {
    const degree = degreeForPath(path);
    counts.set(degree, (counts.get(degree) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

export function sapGain(size: number): number {
  return 0.15 + 0.35 * Math.min(1, Math.max(0, size));
}

export function birdsPerMinute(phase: SkyPhase): number {
  return BIRDS[phase];
}

export function cricketsOn(phase: SkyPhase, season: Season): boolean {
  return phase === 'night' && (season === 'summer' || season === 'autumn');
}

export function rustleFrequency(id: string): number {
  return 300 + (hashString(id) % 900);
}

export interface LeafLimiter {
  allow(nowMs: number): boolean;
}

export function createLeafLimiter(maxPerSecond = LEAF_TICKS_PER_SECOND): LeafLimiter {
  const times: number[] = [];
  return {
    allow(nowMs: number): boolean {
      while (times.length > 0 && nowMs - times[0] >= 1000) times.shift();
      if (times.length >= maxPerSecond) return false;
      times.push(nowMs);
      return true;
    },
  };
}
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/unit/sound/score.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/sound/score.ts tests/unit/sound/score.test.ts
git commit -m "feat(sound): pure score — notes by language, ambience by time and season"
```

---

### Task 14: Sound engine, toggle and orchard events

**Files:**
- Create: `src/sound/engine.ts`, `src/ui/sound-toggle.ts`, `tests/unit/ui/sound-toggle.test.ts`, `tests/e2e/sound.spec.ts`
- Modify: `src/orchard/sap-view.ts`, `src/orchard/extras.ts`, `src/layouts/OrchardLayout.astro`

**Interfaces:**
- Consumes: Task 13 score; `atmosphereFor` (Task 6); `TreeView.files`/`language` (Task 10); `thicknessFor` (`sap.ts`).
- Produces:
  - Window events from the orchard: `orchard:sap` `{ projectId: string; paths: string[]; size: number; language: string | null }`, `orchard:leaf` `{}`. (Existing: `orchard:hover` `{ id }`, `orchard:anomaly`.)
  - `src/sound/engine.ts`: `interface SoundEngine { start(): Promise<void>; stop(): void; isRunning(): boolean }`, `createSoundEngine(win?: Window): SoundEngine`.
  - `src/ui/sound-toggle.ts`: `SOUND_KEY = 'orchurate.sound'`, `storedSoundOn(storage?): boolean`, `initSoundToggle(engine: SoundEngine, doc?: Document, win?: Window): void`.
  - Markup: `button#sound-toggle[aria-pressed]` in `#orchard-corner`.

- [ ] **Step 1: Write the failing tests**

`tests/unit/ui/sound-toggle.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { SOUND_KEY, storedSoundOn } from '../../../src/ui/sound-toggle';

const storage = (value: string | null) => ({ getItem: (k: string) => (k === SOUND_KEY ? value : null) }) as unknown as Storage;

describe('storedSoundOn', () => {
  it('is on only when the visitor turned it on', () => {
    expect(storedSoundOn(storage('on'))).toBe(true);
    expect(storedSoundOn(storage('off'))).toBe(false);
    expect(storedSoundOn(storage(null))).toBe(false);
  });

  it('is off when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(storedSoundOn(blocked)).toBe(false);
  });
});
```

`tests/e2e/sound.spec.ts`:

```ts
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __audioContexts: number; AudioContext: typeof AudioContext };
    w.__audioContexts = 0;
    const Original = window.AudioContext;
    w.AudioContext = class extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        w.__audioContexts += 1;
      }
    } as typeof AudioContext;
  });
});

const contexts = (page: Page) => page.evaluate(() => (window as unknown as { __audioContexts: number }).__audioContexts);

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('no audio starts until the visitor turns sound on', async ({ page }) => {
  // #given
  await open(page);
  expect(await contexts(page)).toBe(0);

  // #when
  await page.locator('#sound-toggle').click();

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => contexts(page)).toBe(1);
});

test('a returning visitor keeps the choice but waits for a gesture', async ({ page }) => {
  // #given
  await open(page);
  await page.locator('#sound-toggle').click();

  // #when
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await contexts(page)).toBe(0);
  await page.keyboard.press('Shift');
  await expect.poll(() => contexts(page)).toBe(1);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/ui/sound-toggle.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Emit orchard events**

In `src/orchard/sap-view.ts`, at the end of `startPulse` (after `s.active = { … };`), add:

```ts
    window.dispatchEvent(
      new CustomEvent('orchard:sap', {
        detail: {
          projectId: view.id,
          paths: commit.f.map((f) => view.files[f]).filter((p): p is string => Boolean(p)),
          size: thicknessFor(commit),
          language: view.language,
        },
      }),
    );
```

and at the end of `spawnLeaf` add `window.dispatchEvent(new CustomEvent('orchard:leaf'));`.

- [ ] **Step 4: Build the engine and the toggle**

`src/sound/engine.ts`:

```ts
import { atmosphereFor } from '../orchard/atmosphere';
import { birdsPerMinute, createLeafLimiter, cricketsOn, MASTER_GAIN, noteFrequency, rustleFrequency, sapDegree, sapGain } from './score';

export interface SoundEngine {
  start(): Promise<void>;
  stop(): void;
  isRunning(): boolean;
}

interface SapDetail {
  paths: string[];
  size: number;
  language: string | null;
}

const AMBIENCE_MS = 1000;
const AIR_MS = 250;
const MAX_AIR_GAIN = 0.12;

export function createSoundEngine(win: Window = window): SoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let air: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  const timers: number[] = [];
  const listeners: Array<[string, EventListener]> = [];
  const leaves = createLeafLimiter();
  let lastScroll = win.scrollY;

  const listen = (name: string, fn: EventListener): void => {
    win.addEventListener(name, fn);
    listeners.push([name, fn]);
  };

  const tone = (freq: number, duration: number, gain: number, type: OscillatorType = 'sine', sweepTo?: number): void => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  };

  const noiseBurst = (center: number, duration: number, gain: number): void => {
    if (!ctx || !master || !noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + duration);
  };

  const startBed = (c: AudioContext, out: GainNode): void => {
    const hum = c.createGain();
    hum.gain.value = 0.06;
    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 400;
    for (const freq of [55, 55.4]) {
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(lowpass);
      osc.start();
    }
    lowpass.connect(hum).connect(out);

    const loop = c.createBufferSource();
    loop.buffer = noise;
    loop.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 800;
    band.Q.value = 0.7;
    air = c.createGain();
    air.gain.value = 0;
    loop.connect(band).connect(air).connect(out);
    loop.start();
  };

  const onVisibility = (): void => {
    if (!ctx) return;
    void (document.hidden ? ctx.suspend() : ctx.resume());
  };

  return {
    async start(): Promise<void> {
      if (ctx) return;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = MASTER_GAIN;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      startBed(ctx, master);

      timers.push(
        win.setInterval(() => {
          const atm = atmosphereFor(new Date());
          if (Math.random() < birdsPerMinute(atm.phase) / 60) tone(2200 + Math.random() * 800, 0.12, 0.08, 'sine', 3400 + Math.random() * 600);
          if (cricketsOn(atm.phase, atm.season)) noiseBurst(4500, 0.05, 0.015);
        }, AMBIENCE_MS),
        win.setInterval(() => {
          if (!ctx || !air) return;
          const speed = (Math.abs(win.scrollY - lastScroll) * 1000) / AIR_MS;
          lastScroll = win.scrollY;
          air.gain.setTargetAtTime(Math.min(MAX_AIR_GAIN, speed / 4000), ctx.currentTime, 0.3);
        }, AIR_MS),
      );

      listen('orchard:sap', (e) => {
        const d = (e as CustomEvent<SapDetail>).detail;
        tone(noteFrequency(sapDegree(d.paths, d.language)), 1.2, sapGain(d.size) * 0.25, 'triangle');
      });
      listen('orchard:leaf', () => {
        if (leaves.allow(performance.now())) noiseBurst(6000, 0.03, 0.01);
      });
      listen('orchard:hover', (e) => {
        const id = (e as CustomEvent<{ id: string | null }>).detail.id;
        if (id) noiseBurst(rustleFrequency(id), 0.4, 0.03);
      });
      listen('orchard:anomaly', () => {
        tone(1046.5, 1.5, 0.12);
        tone(1568, 1.8, 0.08);
      });
      document.addEventListener('visibilitychange', onVisibility);
      await ctx.resume();
    },
    stop(): void {
      timers.splice(0).forEach((id) => win.clearInterval(id));
      listeners.splice(0).forEach(([name, fn]) => win.removeEventListener(name, fn));
      document.removeEventListener('visibilitychange', onVisibility);
      void ctx?.close();
      ctx = null;
      master = null;
      air = null;
      noise = null;
    },
    isRunning: () => ctx !== null,
  };
}
```

`src/ui/sound-toggle.ts`:

```ts
import type { SoundEngine } from '../sound/engine';

export const SOUND_KEY = 'orchurate.sound';

export function storedSoundOn(storage: Pick<Storage, 'getItem'> = localStorage): boolean {
  try {
    return storage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function initSoundToggle(engine: SoundEngine, doc: Document = document, win: Window = window): void {
  const button = doc.getElementById('sound-toggle');
  if (!button) return;
  const render = (on: boolean): void => {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'Sound on' : 'Sound off';
  };
  const save = (on: boolean): void => {
    try {
      win.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch (err) {
      console.warn('orchurate: could not remember the sound choice', err);
    }
  };

  let on = storedSoundOn(win.localStorage);
  render(on);

  button.addEventListener('click', () => {
    on = !on;
    render(on);
    save(on);
    if (on) void engine.start();
    else engine.stop();
  });

  if (on) {
    const resume = (): void => {
      doc.removeEventListener('pointerdown', resume, true);
      doc.removeEventListener('keydown', resume, true);
      if (on && !engine.isRunning()) void engine.start();
    };
    doc.addEventListener('pointerdown', resume, true);
    doc.addEventListener('keydown', resume, true);
  }
}
```

In `src/layouts/OrchardLayout.astro`, inside `#orchard-corner` after the closing `</div>` of `.capture`, add:

```astro
        <button type="button" id="sound-toggle" class="corner-button" aria-pressed="false">Sound off</button>
```

In `src/orchard/extras.ts` add `import { createSoundEngine } from '../sound/engine';` and `import { initSoundToggle } from '../ui/sound-toggle';`, and at the end of `attachExtras` (after `attachAnomaly(handle);`) add `initSoundToggle(createSoundEngine());`.

- [ ] **Step 5: Run everything and listen**

Run: `npx vitest run && npm run build && npm run check:size && npx playwright test --workers=2`
Expected: all pass, including `sound.spec.ts`; size budgets OK.

Run `npm run preview`, turn sound on, and listen: a quiet hum, air swelling when you scroll, birds or insects depending on the time, a soft note each time sap rises, a rustle when hovering a tree.

- [ ] **Step 6: Commit**

```bash
git add src tests
git commit -m "feat(sound): synthesized soundscape — hum, air, birds, insects, sap notes

Off by default; no audio context until the visitor turns it on, and a
returning visitor's choice waits for their first gesture."
```

---

### Task 15: README and full verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update the README**

In `README.md`, replace the bullet list under the intro with:

```markdown
- Each tree's shape is its repository's folders and files; every glowing
  character is sampled from its real source.
- Amber pulses rising up the trunks are real commits; deleted lines fall as leaves.
- The sky follows the visitor's clock and season: stars, tonight's real moon
  phase, an aurora, a distant forest and fog.
- Every project has its own page (`/p/<id>/`) with a share image captured from
  the orchard itself, plus a sitemap, structured data and `llms.txt`.
- Capture scan saves the orchard as a wallpaper (screen, 5K, phone) or as plain
  text; a hidden golden Anomaly unlocks extras; a guestbook (GitHub Discussions
  via giscus) grows visitors' messages into seeds; an optional soundscape is
  synthesized in the browser.
- Every project's real site is one click away in the side list, and the page
  works without JavaScript.
```

and add under "Develop":

```markdown
npm run icons        # regenerate the logo, favicons and manifest (only when the mark changes)
npm run capture:og   # after a build: capture share images into dist/og/
```

and a new section:

```markdown
## Guestbook

Seeds come from the pinned "Seed guestbook" discussion. Hide or delete a
comment on GitHub and its seed disappears after the next build (comments
trigger a rebuild). Configuration lives in `src/config/guestbook.ts`.
```

- [ ] **Step 2: Run the whole pipeline**

Run: `npm test && npx astro check && npm run build && npm run capture:og && npm run check:size && npm run test:e2e`
Expected: all unit tests pass; 0 type errors; every share image captured; size budgets OK; every e2e test passes (the two configured-only guestbook tests skip).

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: describe the atmosphere, share pages and extras"
```

---

### Task 16: Launch

Every step that changes GitHub settings, pushes, or posts publicly needs the owner's explicit go-ahead (**CONFIRM**).

**Files:**
- Modify: `src/config/guestbook.ts`

- [ ] **Step 1: CONFIRM, then enable Discussions**

```bash
gh api -X PATCH repos/momentmaker/orchurate -F has_discussions=true --jq .has_discussions
```

Expected: `true`.

- [ ] **Step 2: Owner creates the category and installs giscus**

Ask the owner to:
1. Open https://github.com/momentmaker/orchurate/discussions/categories → **New category** → name `Seeds`, format **Announcement** → Create.
2. Install the giscus app on the repo: https://github.com/apps/giscus → Install → Only select repositories → `orchurate`.

- [ ] **Step 3: CONFIRM, then create the guestbook thread**

```bash
gh api graphql -f query='query { repository(owner: "momentmaker", name: "orchurate") { id discussionCategories(first: 20) { nodes { id name } } } }'
```

Take the repository `id` and the `Seeds` category `id`, then:

```bash
gh api graphql -f query='mutation($repo: ID!, $cat: ID!) { createDiscussion(input: { repositoryId: $repo, categoryId: $cat, title: "Seed guestbook", body: "Leave a short message. It becomes a seed at the edge of the orchurate orchard and grows over the following weeks." }) { discussion { number url } } }' -f repo=<REPO_ID> -f cat=<CATEGORY_ID>
```

Ask the owner to pin the new discussion (⋯ → Pin discussion).

- [ ] **Step 4: Fill the config and turn the guestbook on**

Set `src/config/guestbook.ts`:

```ts
export const GUESTBOOK: GuestbookConfig = {
  repo: 'momentmaker/orchurate',
  repoId: '<REPO_ID from step 3>',
  category: 'Seeds',
  categoryId: '<CATEGORY_ID from step 3>',
  discussionNumber: <number from step 3>,
};
```

Run: `npm test && GITHUB_TOKEN=$(gh auth token) npm run harvest && npm run build && npm run test:e2e`
Expected: all pass; the two configured-only guestbook tests now run and pass.

```bash
git add src/config/guestbook.ts
git commit -m "feat(guestbook): connect the Seed guestbook discussion"
```

- [ ] **Step 5: CONFIRM, then merge, push and watch the deploy**

```bash
git checkout main && git merge --ff-only <feature-branch> && git push origin main
gh run watch --exit-status "$(gh run list --workflow deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')"
```

Expected: build and deploy succeed; the job summary lists every share image as captured and the harvest with no unexpected warnings.

- [ ] **Step 6: Verify production**

```bash
curl -s https://orchurate.com/p/kept/ | grep -o '<meta property="og:image" content="[^"]*"'
curl -sI https://orchurate.com/og/kept.png | head -1
curl -s https://orchurate.com/sitemap.xml | head -5
curl -s https://orchurate.com/llms.txt | head -8
BASE_URL=https://orchurate.com npx playwright test tests/e2e/seo.spec.ts tests/e2e/anomaly.spec.ts tests/e2e/guestbook.spec.ts --project=webgl
```

Expected: the og:image URL, `HTTP/2 200` for the image, the sitemap and llms.txt content, and the production tests passing. Ask the owner to paste `https://orchurate.com/p/kept/` into a link-preview checker (e.g. opengraph.xyz) and into a chat app to confirm the card shows kept's tree.

- [ ] **Step 7: Remove the finished plan**

```bash
git rm docs/superpowers/plans/2026-12-13-identity-atmosphere-extras.md
git commit -m "chore: identity, atmosphere and extras shipped; remove completed plan"
```

Push only with the owner's confirmation.

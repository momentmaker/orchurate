# The orchard on the GitHub profile: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** orchurate's daily build draws animated, day and night SVGs of the orchard, plus a generated markdown block, for the owner's GitHub profile. A new local `momentmaker/momentmaker` repo holds the profile README and a tiny daily workflow that pastes the block in.

**Architecture:**
- Pure modules in `src/profile/` turn `Overview` + `ProjectDetail` data into SVG strings and markdown, reusing:
  - the orchard's own tree builder
  - the season, weather and moon logic
  - `walkOrder`
- `scripts/profile.ts` writes them to `dist/profile/` after the Astro build. The deploy serves them at `https://orchurate.com/profile/`.
- The profile repo is plain Node with no dependencies.

**Tech Stack:** TypeScript, Vitest, tsx, Node 24 (`node:test` in the profile repo), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-15-orchurate-github-profile-design.md`

## Global Constraints

- The owner's code rules:
  - no comments that restate code
  - explicit return types on exported functions
  - kebab-case file names
  - American English
  - no floating promises
- Every test body carries `// #then` (enforced by `tests/unit/test-style.test.ts`); use `// #given` and `// #when` where they apply.
- No new npm dependencies.
- The JS budget is untouched: nothing here ships to the browser bundle.
- **Determinism.** Randomness only through `seeded(...)` from `src/lib/prng.ts`, keyed by `dateKey(date)` (`YYYY-MM-DD`, UTC) and the project id. The same input gives byte-identical output.
- **Every SVG file:**
  - starts with `SOURCE_NOTE`
  - embeds the JetBrains Mono latin 400 woff2 as base64
  - contains `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`
  - escapes all data text
- **Budgets (raw bytes):**
  - banner ≤ 350 KB
  - tile ≤ 150 KB
  - rings ≤ 60 KB
- **Constants:** `BANNER_GLYPHS = 700`, `TILE_GLYPHS = 900`, `SAP_DAYS = 14`, `FRUIT_DAYS = 30`, fruit message cut at 60, tagline cut at 48, weekly window 7 days, at most 3 weekly items.
- **Outward-facing steps need the owner's go-ahead** and are not in this plan: pushing orchurate, creating the GitHub repo `momentmaker/momentmaker`, and pushing it. The profile repo is created locally only.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never use `--no-verify`.

## Rulings made while planning (spec vs. code)

- **Guestbook vocabulary.** The guestbook is a GitHub Discussion (`https://github.com/momentmaker/orchurate/discussions/1`), and its entries are called "seeds" on the site.
  - The weekly item reads `<k> new seeds planted` (`1 new seed planted`), not "notes".
  - The README footer links to the discussion as "plant a seed", not `/#guestbook`. Visitors are already on GitHub.
- **Glyph source.** Trees use `overview.projects[].glyphs`, about 2,000 per tree, which is enough for 700 or 900 samples. Details are used only for commits.
- **Anomaly placement.** The anomaly sits at its real `overview.anomaly.glyphIndex` in that tree, in the sway band it belongs to.
- **Fruit message.** It is the tile's third caption line (`● <message>`), not text beside the fruit on the tree. Sixty characters beside a twig would overflow a 400 px tile.
- **The quiet week** renders `**This week in the orchard:** a quiet week.`
- **Weekly item order:**
  1. sprouted projects
  2. growth and pruning, by |n|, largest first
  3. the seeds item, always kept if present
  
  Total is capped at 3. A sprouted project gets no growth item.
- **Sap** is a line from the tree's base to `trunkTop`.
- **Unit tests run on a synthetic orchard** (`tests/helpers/profile-fixture.ts`). `public/data/` is not committed, and CI runs unit tests before the harvest. Real files are checked by `check:size` in the deploy.

## Review Focus

1. **Data text with `& < > " '` or markdown characters,** in names, taglines, commit messages and anomaly chars. It must be escaped in SVG and in `block.md`, so no broken image and no injected markup. Tests: Task 3 (`treeSvg` escapes glyphs), Task 6 (tile escapes tagline and fruit), Task 8 (block escapes alt, week escapes names).
2. **A seedling, or a project with no commits and no `firstCommit`.** It is drawn as a seedling with no sap, no fruit and no crash. Tests: Task 5 (banner with a seedling), Task 6 (seedling tile).
3. **An anomaly that points at a missing project or an out-of-range index.** No anomaly is drawn and nothing crashes. Test: Task 3 (`treeArt` with a bad index).
4. **Many years or many projects.** The rings stay inside the image and the banner trees stay inside the margins. Tests: Task 7 (30 years), Task 5 (layout bounds with 14 trees).
5. **`block.md` is an error page, oversized, or carries foreign links or comments.** The profile workflow rejects it and the README is untouched. Tests: Task 10.

---

### Task 1: Count commits per year in the harvest

**Files:**
- Modify: `src/lib/types.ts` (the `Totals` interface)
- Modify: `harvest/history.ts`
- Modify: `harvest/harvest.ts` (the empty totals in `seedlingOverview`)
- Test: `tests/unit/harvest/history.test.ts`, `tests/unit/harvest/harvest.test.ts`

**Interfaces:**
- Produces: `Totals.years: Record<string, number>`. Keys are UTC years as strings, counted over every commit in the log, not only the capped list.

- [ ] **Step 1: Write the failing test.** Add it inside `describe('parseGitLog', …)` in `tests/unit/harvest/history.test.ts`:

```ts
  it('counts commits per UTC year across the whole log, past the detail cap', () => {
    // #given
    const log =
      record(1_735_689_600, 'new year', ['1\t0\tsrc/a.ts']) +
      record(1_735_689_599, 'last second of 2024', ['1\t0\tsrc/a.ts']) +
      record(1_700_000_100, 'b', ['1\t0\tsrc/a.ts']) +
      record(1_700_000_000, 'a', ['1\t0\tsrc/a.ts']);

    // #when
    const { totals, commits } = parseGitLog(log, pathIndex, 1);

    // #then
    expect(commits).toHaveLength(1);
    expect(totals.years).toEqual({ '2025': 1, '2024': 1, '2023': 2 });
  });
```

- [ ] **Step 2: Run it and watch it fail.**
  - Run: `npx vitest run tests/unit/harvest/history.test.ts`
  - Expected: FAIL, because `totals.years` is `undefined`.

- [ ] **Step 3: Implement.**

In `src/lib/types.ts`, give `Totals` a `years` field:

```ts
export interface Totals {
  commits: number;
  added: number;
  deleted: number;
  years: Record<string, number>;
}
```

In `harvest/history.ts`, change the totals initializer and count each commit:

```ts
  const totals: Totals = { commits: 0, added: 0, deleted: 0, years: {} };
```

```ts
    totals.commits += 1;
    totals.added += a;
    totals.deleted += d;
    const year = String(new Date(t * 1000).getUTCFullYear());
    totals.years[year] = (totals.years[year] ?? 0) + 1;
```

In `harvest/harvest.ts` `seedlingOverview`:

```ts
    totals: { commits: 0, added: 0, deleted: 0, years: {} },
```

Update the two existing exact expectations:
- `tests/unit/harvest/history.test.ts`, "totals every commit": `{ commits: 2, added: 19, deleted: 7, years: { '1970': 2 } }`
- `tests/unit/harvest/harvest.test.ts`, "grows a tree from a real repo…": `{ commits: 2, added: 7, deleted: 0, years: { '2023': 2 } }`

- [ ] **Step 4: Run the harvest tests and the type check.**
  - Run: `npx vitest run tests/unit/harvest && npx tsc --noEmit -p .`
  - Expected: all pass, 0 type errors. If `tsc` reports other `Totals` literals, add `years: {}` to each.

- [ ] **Step 5: Commit.**

```bash
git add src/lib/types.ts harvest/history.ts harvest/harvest.ts tests/unit/harvest
git commit -m "feat(harvest): count commits per year for the profile's growth rings

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: SVG foundation, XML check and profile budgets

**Files:**
- Create: `src/profile/svg.ts`
- Create: `tests/helpers/xml.ts`
- Create: `tests/helpers/profile-fixture.ts`
- Modify: `scripts/budgets.ts`, `scripts/check-size.ts`
- Test: `tests/unit/profile/svg.test.ts`, `tests/unit/profile/xml-helper.test.ts`, `tests/unit/scripts/budgets.test.ts`

**Interfaces:**
- Produces, from `src/profile/svg.ts`:
  - `type Mode = 'day' | 'night'`
  - `MODES: Mode[]`
  - `SOURCE_NOTE: string`
  - `escapeXml(s: string): string`
  - `hex(c: number): string`
  - `round(n: number): string`
  - `cut(s: string, max: number): string`
  - `dateKey(d: Date): string`
  - `phaseFor(mode: Mode): SkyPhase`
  - `svgDocument(p: SvgParts): string`, with `SvgParts = { width; height; title; fontBase64; css; body }`
- Produces, from `scripts/budgets.ts`: `PROFILE_BANNER_BUDGET`, `PROFILE_TILE_BUDGET`, `PROFILE_RINGS_BUDGET`, and `checkBudgets` covering `dist/profile/*.svg`.
- Produces, from `tests/helpers/xml.ts`: `xmlProblems(doc: string): string[]` (empty means well-formed).
- Produces, from `tests/helpers/profile-fixture.ts`:
  - `fixtureProject(id, options?)`
  - `fixtureOverview(projects, extras?)`
  - `fixtureInput(overview, options?)`
  - `FONT = 'AAAA'`

- [ ] **Step 1: Write the XML helper and its failing tests.**

`tests/helpers/xml.ts`:

```ts
const TAG = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
const BAD_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/;

export function xmlProblems(doc: string): string[] {
  const src = doc.replace(/<!--[\s\S]*?-->/g, '');
  const problems: string[] = [];
  const stack: string[] = [];
  let roots = 0;
  let at = 0;
  for (const m of src.matchAll(TAG)) {
    const text = src.slice(at, m.index);
    if (text.includes('<') || BAD_AMP.test(text)) problems.push(`bad text before offset ${m.index}: ${text.slice(0, 40)}`);
    if (BAD_AMP.test(m[3])) problems.push(`bad attribute at offset ${m.index}`);
    const [, closing, name, , selfClosing] = m;
    if (closing) {
      const open = stack.pop();
      if (open !== name) problems.push(`</${name}> closes <${open ?? 'nothing'}>`);
    } else {
      if (stack.length === 0) roots += 1;
      if (!selfClosing) stack.push(name);
    }
    at = m.index + m[0].length;
  }
  const tail = src.slice(at);
  if (tail.includes('<') || BAD_AMP.test(tail)) problems.push('bad text after the last tag');
  if (stack.length > 0) problems.push(`unclosed: ${stack.join(', ')}`);
  if (roots !== 1) problems.push(`expected one root element, found ${roots}`);
  return problems;
}
```

`tests/unit/profile/xml-helper.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { xmlProblems } from '../../helpers/xml';

describe('xmlProblems', () => {
  it('accepts a nested document with a leading comment and entities', () => {
    // #then
    expect(xmlProblems('<!-- hi --><svg a="1"><g><text>&lt;&amp;</text><rect/></g></svg>')).toEqual([]);
  });

  it('flags a mismatched close', () => {
    // #then
    expect(xmlProblems('<svg><g></svg>')).not.toEqual([]);
  });

  it('flags a raw ampersand and a raw angle bracket in text', () => {
    // #then
    expect(xmlProblems('<svg><text>a & b</text></svg>')).not.toEqual([]);
    expect(xmlProblems('<svg><text>a < b</text></svg>')).not.toEqual([]);
  });

  it('flags two roots and an unclosed element', () => {
    // #then
    expect(xmlProblems('<a></a><b></b>')).not.toEqual([]);
    expect(xmlProblems('<svg><g>')).not.toEqual([]);
  });
});
```

- [ ] **Step 2: Write the failing `svg.ts` tests.** Create `tests/unit/profile/svg.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { cut, dateKey, escapeXml, hex, phaseFor, round, SOURCE_NOTE, svgDocument } from '../../../src/profile/svg';
import { xmlProblems } from '../../helpers/xml';

const doc = (): string =>
  svgDocument({ width: 10, height: 20, title: 'a & <b>', fontBase64: 'QUJD', css: '.x{fill:red}', body: '<rect width="1" height="1"/>' });

describe('svg helpers', () => {
  it('escapes the five XML characters', () => {
    // #then
    expect(escapeXml(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });

  it('formats colors as six-digit hex', () => {
    // #then
    expect(hex(0x00ff0a)).toBe('#00ff0a');
  });

  it('rounds to one decimal without negative zero', () => {
    // #then
    expect(round(12.345)).toBe('12.3');
    expect(round(-0.01)).toBe('0');
  });

  it('cuts by characters, ending in an ellipsis within the limit', () => {
    // #then
    expect(cut('short', 10)).toBe('short');
    expect(cut('🌱abcdefgh', 5)).toBe('🌱abc…');
    expect(Array.from(cut('x'.repeat(80), 60))).toHaveLength(60);
  });

  it('keys by UTC date and maps modes to sky phases', () => {
    // #then
    expect(dateKey(new Date('2026-07-15T23:30:00Z'))).toBe('2026-07-15');
    expect(phaseFor('day')).toBe('day');
    expect(phaseFor('night')).toBe('night');
  });
});

describe('svgDocument', () => {
  it('starts with the source note', () => {
    // #then
    expect(doc().startsWith(SOURCE_NOTE)).toBe(true);
  });

  it('embeds the font and stops all motion under reduced motion', () => {
    // #then
    expect(doc()).toContain('url(data:font/woff2;base64,QUJD)');
    expect(doc()).toContain('@media (prefers-reduced-motion:reduce){*{animation:none!important}}');
  });

  it('escapes the title and is well-formed', () => {
    // #then
    expect(doc()).toContain('<title>a &amp; &lt;b&gt;</title>');
    expect(xmlProblems(doc())).toEqual([]);
  });
});
```

- [ ] **Step 3: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile`
  - Expected: the helper tests pass, and `svg.test.ts` fails because it cannot resolve `src/profile/svg`.

- [ ] **Step 4: Implement `src/profile/svg.ts`.**

```ts
import type { SkyPhase } from '../orchard/seasons';

export type Mode = 'day' | 'night';
export const MODES: Mode[] = ['day', 'night'];

export const SOURCE_NOTE =
  "<!-- know within, do without · this orchard grows from the code of momentmaker's projects · walk it at https://orchurate.com -->";

export interface SvgParts {
  width: number;
  height: number;
  title: string;
  fontBase64: string;
  css: string;
  body: string;
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

export function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function hex(c: number): string {
  return `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function round(n: number): string {
  const r = Math.round(n * 10) / 10;
  return (r === 0 ? 0 : r).toString();
}

export function cut(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join('')}…`;
}

export function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function phaseFor(mode: Mode): SkyPhase {
  return mode === 'day' ? 'day' : 'night';
}

export function svgDocument(p: SvgParts): string {
  const style =
    `@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${p.fontBase64}) format("woff2")}` +
    'text{font-family:"JetBrains Mono",ui-monospace,monospace}' +
    p.css +
    '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  return [
    SOURCE_NOTE,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${p.width}" height="${p.height}" viewBox="0 0 ${p.width} ${p.height}" role="img">`,
    `<title>${escapeXml(p.title)}</title>`,
    `<style>${style}</style>`,
    p.body,
    '</svg>',
  ].join('\n');
}
```

- [ ] **Step 5: Write the failing budget tests.** Append these to `tests/unit/scripts/budgets.test.ts` and extend its import with `PROFILE_BANNER_BUDGET, PROFILE_RINGS_BUDGET, PROFILE_TILE_BUDGET`:

```ts
describe('profile budgets', () => {
  it('passes profile images at their budgets', () => {
    // #then
    expect(
      checkBudgets([
        { path: 'dist/profile/banner-day.svg', gzBytes: 0, bytes: PROFILE_BANNER_BUDGET },
        { path: 'dist/profile/tree-kept-night.svg', gzBytes: 0, bytes: PROFILE_TILE_BUDGET },
        { path: 'dist/profile/rings-day.svg', gzBytes: 0, bytes: PROFILE_RINGS_BUDGET },
      ]),
    ).toEqual([]);
  });

  it('flags each kind of profile image over its own budget', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/profile/banner-night.svg', gzBytes: 0, bytes: PROFILE_BANNER_BUDGET + 1 },
      { path: 'dist/profile/tree-kept-day.svg', gzBytes: 0, bytes: PROFILE_TILE_BUDGET + 1 },
      { path: 'dist/profile/rings-night.svg', gzBytes: 0, bytes: PROFILE_RINGS_BUDGET + 1 },
    ]);

    // #then
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^dist\/profile\/banner-night\.svg is .* over the 350\.0 KB budget$/);
    expect(problems[1]).toMatch(/over the 150\.0 KB budget$/);
    expect(problems[2]).toMatch(/over the 60\.0 KB budget$/);
  });
});
```

- [ ] **Step 6: Implement the budgets.**

In `scripts/budgets.ts`, add the constants after `OG_BUDGET`:

```ts
export const PROFILE_BANNER_BUDGET = 350 * 1024;
export const PROFILE_TILE_BUDGET = 150 * 1024;
export const PROFILE_RINGS_BUDGET = 60 * 1024;

function profileBudget(path: string): number {
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (name.startsWith('banner-')) return PROFILE_BANNER_BUDGET;
  if (name.startsWith('rings-')) return PROFILE_RINGS_BUDGET;
  return PROFILE_TILE_BUDGET;
}
```

Then add this before `return problems;` in `checkBudgets`:

```ts
  for (const f of files.filter((x) => x.path.includes('/profile/') && x.path.endsWith('.svg'))) {
    const limit = profileBudget(f.path);
    if (f.bytes > limit) problems.push(`${f.path} is ${kb(f.bytes)}, over the ${kb(limit)} budget`);
  }
```

In `scripts/check-size.ts`, extend the filter:

```ts
  .filter(
    (p) =>
      p.endsWith('.js') ||
      (p.includes('/data/') && p.endsWith('.json')) ||
      (p.includes('/og/') && p.endsWith('.png')) ||
      (p.includes('/profile/') && p.endsWith('.svg')),
  )
```

- [ ] **Step 7: Write the shared fixture** in `tests/helpers/profile-fixture.ts`. Later tasks use it.

```ts
import type { CommitRecord, FirstCommit, Overview, OverviewProject, ProjectDetail, Seed, TreeNode, Zone } from '../../src/lib/types';
import type { ProfileInput } from '../../src/profile/input';

export const FONT = 'AAAA';
const CODE = 'export const grow = (tree) => tree.map((x) => x + 1); // <&> "ok"';

export interface FixtureOptions {
  status?: 'grown' | 'seedling';
  zone?: Zone;
  glyphs?: number;
  files?: number;
  lines?: number;
  commits?: CommitRecord[];
  firstCommit?: FirstCommit | null;
  years?: Record<string, number>;
  name?: string;
  tagline?: string;
}

function fixtureTree(files: number, lines: number): TreeNode {
  const per = Math.max(1, Math.ceil(files / 4));
  const children: TreeNode[] = [];
  for (let d = 0; d < 4; d++) {
    const indices = Array.from({ length: per }, (_, k) => d * per + k).filter((i) => i < files);
    if (indices.length === 0) continue;
    children.push({
      name: `dir${d}`,
      lines: Math.round(lines / 4),
      children: indices.map((i) => ({ name: `f${i}.ts`, lines: Math.max(1, Math.round(lines / files)), files: [i] })),
    });
  }
  return { name: 'root', lines, children };
}

export function fixtureProject(id: string, o: FixtureOptions = {}): OverviewProject {
  const status = o.status ?? 'grown';
  const files = o.files ?? 40;
  const lines = o.lines ?? 40_000;
  const count = status === 'grown' ? (o.glyphs ?? 2000) : 0;
  const chars = Array.from({ length: count }, (_, i) => CODE[i % CODE.length]);
  return {
    entry: { id, name: o.name ?? id, tagline: o.tagline ?? `${id} grows here`, kind: 'app', zone: o.zone ?? 'grove', links: [] },
    status,
    tree: status === 'grown' ? fixtureTree(files, lines) : null,
    glyphs: { chars, file: chars.map((_, i) => i % files), line: chars.map(() => 1) },
    commits: o.commits ?? [],
    totals: { commits: 0, added: 0, deleted: 0, years: o.years ?? {} },
    releases: [],
    license: null,
    languages: [],
    firstCommit: o.firstCommit === undefined ? { t: 1_700_000_000, m: 'init' } : o.firstCommit,
    hasDetail: false,
  };
}

export function fixtureOverview(projects: OverviewProject[], extras: Partial<Overview> = {}): Overview {
  return { generatedAt: '2026-07-15T06:17:00.000Z', charset: [], projects, anomaly: null, guestbook: [], ...extras };
}

export function fixtureSeed(createdAt: string): Seed {
  return { author: 'someone', text: 'hello', createdAt, golden: false };
}

export function fixtureInput(overview: Overview, o: { date?: string; details?: ProjectDetail[] } = {}): ProfileInput {
  return {
    overview,
    details: new Map((o.details ?? []).map((d) => [d.id, d])),
    date: new Date(o.date ?? overview.generatedAt),
    fontBase64: FONT,
  };
}
```

`ProfileInput` is created in Task 3 Step 3. Until then this helper won't type-check, so commit it with Task 3, not here.

- [ ] **Step 8: Run the tests.**
  - Run: `npx vitest run tests/unit/profile tests/unit/scripts/budgets.test.ts`
  - Expected: all pass.

- [ ] **Step 9: Commit,** without the fixture helper.

```bash
git add src/profile/svg.ts tests/helpers/xml.ts tests/unit/profile scripts/budgets.ts scripts/check-size.ts tests/unit/scripts/budgets.test.ts
git commit -m "feat(profile): SVG document shell, XML check and size budgets for profile images

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Glyph sampling and tree art

**Files:**
- Create: `src/profile/input.ts`, `src/profile/sample.ts`, `src/profile/tree-art.ts`
- Add: `tests/helpers/profile-fixture.ts` (written in Task 2 Step 7)
- Test: `tests/unit/profile/sample.test.ts`, `tests/unit/profile/tree-art.test.ts`

**Interfaces:**
- Consumes: `escapeXml`, `round` from Task 2; `buildTree`, `buildSeedling` from `src/orchard/tree-builder.ts`; `glyphVisible` from `src/orchard/sap.ts`.
- Produces, from `src/profile/input.ts`:
  - `interface ProfileInput { overview: Overview; details: ReadonlyMap<string, ProjectDetail>; date: Date; fontBase64: string }`
  - `commitsOf(input: ProfileInput, p: OverviewProject): CommitRecord[]`
- Produces, from `src/profile/sample.ts`: `sampleIndices(total: number, count: number, ...key: string[]): number[]`, ascending and without duplicates.
- Produces, from `src/profile/tree-art.ts`:
  - `interface Glyph { char: string; x: number; y: number; z: number }`
  - `interface TreeArt { glyphs: Glyph[]; height: number; radius: number; trunkTop: V3; twigs: V3[]; seedling: boolean; anomaly: Glyph | null }`
  - `interface Placement { x: number; baseY: number; scale: number; color: string; fontSize: number; delay: number }`
  - `GLYPH_WORLD = 0.32`
  - `BREEZE_CSS: string`
  - `treeArt(project: OverviewProject, glyphCount: number, anomalyIndex: number | null, ...key: string[]): TreeArt`
  - `treeSvg(art: TreeArt, at: Placement, anomalyChar?: string | null): string`
  - `toScreen(at: Placement, p: { x: number; y: number }): { x: number; y: number }`

- [ ] **Step 1: Write the failing tests.**

`tests/unit/profile/sample.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { sampleIndices } from '../../../src/profile/sample';

describe('sampleIndices', () => {
  it('is seeded: the same key gives the same sample, another key another', () => {
    // #then
    expect(sampleIndices(2000, 700, 'k', 'a')).toEqual(sampleIndices(2000, 700, 'k', 'a'));
    expect(sampleIndices(2000, 700, 'k', 'a')).not.toEqual(sampleIndices(2000, 700, 'k', 'b'));
  });

  it('draws without replacement, in ascending order', () => {
    // #when
    const s = sampleIndices(2000, 700, 'k');

    // #then
    expect(new Set(s).size).toBe(700);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
    expect(s.every((i) => i >= 0 && i < 2000)).toBe(true);
  });

  it('caps at the total and handles zero', () => {
    // #then
    expect(sampleIndices(5, 700, 'k')).toEqual([0, 1, 2, 3, 4]);
    expect(sampleIndices(0, 700, 'k')).toEqual([]);
    expect(sampleIndices(10, 0, 'k')).toEqual([]);
  });
});
```

`tests/unit/profile/tree-art.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildTree } from '../../../src/orchard/tree-builder';
import { treeArt, treeSvg, type Placement } from '../../../src/profile/tree-art';
import { xmlProblems } from '../../helpers/xml';
import { fixtureProject } from '../../helpers/profile-fixture';

const at: Placement = { x: 200, baseY: 220, scale: 17, color: '#7df9ff', fontSize: 6, delay: 0.5 };
const wrap = (body: string): string => `<svg>${body}</svg>`;

describe('treeArt', () => {
  it('samples up to the requested number of visible glyphs from a grown tree', () => {
    // #when
    const art = treeArt(fixtureProject('kept'), 700, null, '2026-07-15');

    // #then
    expect(art.seedling).toBe(false);
    expect(art.glyphs.length).toBeGreaterThan(500);
    expect(art.glyphs.length).toBeLessThanOrEqual(700);
    expect(art.glyphs.every((g) => !/\s/.test(g.char))).toBe(true);
  });

  it('draws a seedling for a seedling project', () => {
    // #when
    const art = treeArt(fixtureProject('sprout', { status: 'seedling' }), 700, null, 'k');

    // #then
    expect(art.seedling).toBe(true);
    expect(art.glyphs).toHaveLength(60);
    expect(art.anomaly).toBeNull();
  });

  it('places the anomaly at its real glyph position', () => {
    // #given
    const p = fixtureProject('kept');
    const built = buildTree(p.tree!, p.glyphs.file, 'kept');

    // #when
    const art = treeArt(p, 700, 1994, 'k');

    // #then
    expect(art.anomaly).toEqual({
      char: p.glyphs.chars[1994],
      x: built.glyphPositions[1994 * 3],
      y: built.glyphPositions[1994 * 3 + 1],
      z: built.glyphPositions[1994 * 3 + 2],
    });
  });

  it('ignores an out-of-range anomaly index', () => {
    // #then
    expect(treeArt(fixtureProject('kept'), 700, 99_999, 'k').anomaly).toBeNull();
    expect(treeArt(fixtureProject('kept'), 700, -1, 'k').anomaly).toBeNull();
  });
});

describe('treeSvg', () => {
  it('groups glyphs into three swaying bands anchored at the tree base', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('kept'), 700, null, 'k'), at);

    // #then
    for (const b of [0, 1, 2]) expect(svg).toContain(`class="b${b}" style="transform-origin:200px 220px;animation-delay:0.5s"`);
    expect(xmlProblems(wrap(svg))).toEqual([]);
  });

  it('escapes glyph characters', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('kept'), 2000, null, 'k'), at);

    // #then
    expect(svg).toContain('&lt;');
    expect(svg).toContain('&amp;');
    expect(xmlProblems(wrap(svg))).toEqual([]);
  });

  it('draws the anomaly in gold only when a character is given', () => {
    // #given
    const art = treeArt(fixtureProject('kept'), 700, 10, 'k');

    // #then
    expect(treeSvg(art, at, '&')).toContain('class="anomaly" fill="#f2c14e"');
    expect(treeSvg(art, at, '&')).toContain('>&amp;</text>');
    expect(treeSvg(art, at)).not.toContain('anomaly');
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/sample.test.ts tests/unit/profile/tree-art.test.ts`
  - Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.**

`src/profile/input.ts`:

```ts
import type { CommitRecord, Overview, OverviewProject, ProjectDetail } from '../lib/types';

export interface ProfileInput {
  overview: Overview;
  details: ReadonlyMap<string, ProjectDetail>;
  date: Date;
  fontBase64: string;
}

export function commitsOf(input: ProfileInput, p: OverviewProject): CommitRecord[] {
  return input.details.get(p.entry.id)?.commits ?? p.commits;
}
```

`src/profile/sample.ts`:

```ts
import { seeded } from '../lib/prng';

export function sampleIndices(total: number, count: number, ...key: string[]): number[] {
  const n = Math.max(0, Math.min(total, Math.floor(count)));
  const rng = seeded(...key, 'sample');
  const pool = Array.from({ length: total }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (total - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n).sort((a, b) => a - b);
}
```

`src/profile/tree-art.ts`:

```ts
import type { V3 } from '../orchard/camera';
import { glyphVisible } from '../orchard/sap';
import { buildSeedling, buildTree } from '../orchard/tree-builder';
import type { OverviewProject } from '../lib/types';
import { sampleIndices } from './sample';
import { escapeXml, round } from './svg';

export interface Glyph {
  char: string;
  x: number;
  y: number;
  z: number;
}

export interface TreeArt {
  glyphs: Glyph[];
  height: number;
  radius: number;
  trunkTop: V3;
  twigs: V3[];
  seedling: boolean;
  anomaly: Glyph | null;
}

export interface Placement {
  x: number;
  baseY: number;
  scale: number;
  color: string;
  fontSize: number;
  delay: number;
}

export const GLYPH_WORLD = 0.32;
export const GUST_SECONDS = 12;
export const BAND_SKEW_DEG = [0.4, 1.0, 1.8] as const;
export const ANOMALY_COLOR = '#f2c14e';
const OPACITY = [0.45, 0.63, 0.82, 1] as const;

export const BREEZE_CSS =
  BAND_SKEW_DEG.map(
    (deg, b) =>
      `.b${b}{animation:sway${b} ${GUST_SECONDS}s ease-in-out infinite}` +
      `@keyframes sway${b}{0%,30%,100%{transform:skewX(0deg)}45%{transform:skewX(${-deg}deg)}60%{transform:skewX(${deg / 2}deg)}75%{transform:skewX(${-deg / 4}deg)}}`,
  ).join('') + `.anomaly{animation:glow 4s ease-in-out infinite}@keyframes glow{50%{opacity:.45}}`;

function glyphAt(chars: string[], positions: Float32Array, i: number): Glyph {
  return { char: chars[i], x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] };
}

export function treeArt(project: OverviewProject, glyphCount: number, anomalyIndex: number | null, ...key: string[]): TreeArt {
  const id = project.entry.id;
  const { glyphs } = project;
  if (project.status !== 'grown' || !project.tree || glyphs.chars.length === 0) {
    const { built, chars } = buildSeedling(project.entry.name, id);
    return {
      glyphs: chars.map((_, i) => glyphAt(chars, built.glyphPositions, i)),
      height: built.height,
      radius: built.radius,
      trunkTop: built.trunkTop,
      twigs: [built.trunkTop],
      seedling: true,
      anomaly: null,
    };
  }
  const built = buildTree(project.tree, glyphs.file, id);
  const inRange = anomalyIndex !== null && anomalyIndex >= 0 && anomalyIndex < glyphs.chars.length;
  const picked = sampleIndices(glyphs.chars.length, glyphCount, ...key, id).filter(
    (i) => glyphVisible(glyphs.chars[i]) && !(inRange && i === anomalyIndex),
  );
  return {
    glyphs: picked.map((i) => glyphAt(glyphs.chars, built.glyphPositions, i)),
    height: built.height,
    radius: built.radius,
    trunkTop: built.trunkTop,
    twigs: [...built.twigs.values()],
    seedling: false,
    anomaly: inRange ? glyphAt(glyphs.chars, built.glyphPositions, anomalyIndex) : null,
  };
}

export function toScreen(at: Placement, p: { x: number; y: number }): { x: number; y: number } {
  return { x: at.x + p.x * at.scale, y: at.baseY - p.y * at.scale };
}

function bandOf(art: TreeArt, g: Glyph): number {
  return Math.min(2, Math.max(0, Math.floor((3 * g.y) / Math.max(art.height, 1e-6))));
}

function textAt(at: Placement, g: Glyph, attrs = ''): string {
  const s = toScreen(at, g);
  return `<text${attrs} x="${round(s.x)}" y="${round(s.y)}">${escapeXml(g.char)}</text>`;
}

export function treeSvg(art: TreeArt, at: Placement, anomalyChar: string | null = null): string {
  const bands: string[][][] = [0, 1, 2].map(() => OPACITY.map(() => []));
  for (const g of art.glyphs) {
    const depth = art.radius > 0 ? (g.z + art.radius) / (2 * art.radius) : 1;
    const o = Math.min(3, Math.max(0, Math.floor(depth * 4)));
    bands[bandOf(art, g)][o].push(textAt(at, g));
  }
  if (art.anomaly && anomalyChar !== null) {
    bands[bandOf(art, art.anomaly)][3].push(textAt(at, { ...art.anomaly, char: anomalyChar }, ` class="anomaly" fill="${ANOMALY_COLOR}"`));
  }
  const style = `transform-origin:${round(at.x)}px ${round(at.baseY)}px;animation-delay:${round(at.delay)}s`;
  const body = bands
    .map(
      (layers, b) =>
        `<g class="b${b}" style="${style}">${layers.map((t, o) => (t.length ? `<g opacity="${OPACITY[o]}">${t.join('')}</g>` : '')).join('')}</g>`,
    )
    .join('');
  return `<g fill="${at.color}" font-size="${round(at.fontSize)}" text-anchor="middle">${body}</g>`;
}
```

- [ ] **Step 4: Run the tests and the type check.**
  - Run: `npx vitest run tests/unit/profile && npx tsc --noEmit -p .`
  - Expected: all pass, 0 type errors.

- [ ] **Step 5: Commit.**

```bash
git add src/profile/input.ts src/profile/sample.ts src/profile/tree-art.ts tests/helpers/profile-fixture.ts tests/unit/profile
git commit -m "feat(profile): sample a tree's real glyphs and draw them as swaying SVG text

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Sky, weather and moon

**Files:**
- Create: `src/profile/sky.ts`
- Test: `tests/unit/profile/sky.test.ts`

**Interfaces:**
- Consumes: `SKY`, `PALETTE`, `SEASON_STYLE`, `mixColor`, `type Season` from `src/orchard/seasons.ts`; `WEATHER_STYLES`, `type WeatherKind` from `src/orchard/weather.ts`; `moonIllumination`, `moonPhase` from `src/orchard/atmosphere.ts`; `hex`, `round`, `escapeXml`, `phaseFor`, `type Mode` from Task 2.
- Produces:
  - `WEATHER_PARTICLES = 40`
  - `WEATHER_CSS: string`
  - `skyDefs(mode: Mode): string`, which defines gradient `#sky`
  - `skyRect(width: number, height: number): string`
  - `treeColor(zone: Zone, season: Season): string`
  - `moonPath(phase: number, cx: number, cy: number, r: number): string` (`''` near a new moon)
  - `moonSvg(date: Date, cx: number, cy: number, r: number): string`, a `<g class="moon">`
  - `weatherSvg(kind: WeatherKind, rng: () => number, width: number, groundY: number, count?: number): string`

- [ ] **Step 1: Write the failing tests** in `tests/unit/profile/sky.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { mixColor, PALETTE, SEASON_STYLE, SKY } from '../../../src/orchard/seasons';
import { hex } from '../../../src/profile/svg';
import { moonPath, moonSvg, skyDefs, treeColor, weatherSvg, WEATHER_PARTICLES } from '../../../src/profile/sky';
import { xmlProblems } from '../../helpers/xml';

const flags = (d: string): [string, string] => {
  const m = /A[\d.]+ [\d.]+ 0 0 (\d) .*A[\d.]+ [\d.]+ 0 0 (\d)/.exec(d);
  return [m![1], m![2]];
};

describe('sky', () => {
  it('uses the orchard sky colors for each mode', () => {
    // #then
    expect(skyDefs('day')).toContain(hex(SKY.day.top));
    expect(skyDefs('night')).toContain(hex(SKY.night.bottom));
    expect(skyDefs('day')).not.toEqual(skyDefs('night'));
  });

  it('tints a tree by zone and season', () => {
    // #then
    expect(treeColor('vault', 'autumn')).toBe(hex(mixColor(PALETTE.vault, SEASON_STYLE.autumn.tint, SEASON_STYLE.autumn.mix)));
  });
});

describe('moonPath', () => {
  it('draws nothing at a new moon', () => {
    // #then
    expect(moonPath(0, 50, 50, 20)).toBe('');
  });

  it('lights the right side while waxing and the left while waning', () => {
    // #then
    expect(flags(moonPath(0.1, 50, 50, 20))).toEqual(['1', '0']);
    expect(flags(moonPath(0.4, 50, 50, 20))).toEqual(['1', '1']);
    expect(flags(moonPath(0.6, 50, 50, 20))).toEqual(['0', '0']);
    expect(flags(moonPath(0.9, 50, 50, 20))).toEqual(['0', '1']);
  });

  it('wraps the moon in a group the banner can find', () => {
    // #then
    expect(moonSvg(new Date('2026-07-15T06:00:00Z'), 50, 50, 20)).toMatch(/^<g class="moon">/);
  });
});

describe('weatherSvg', () => {
  it('draws the set number of particles with the kind of motion it needs', () => {
    // #given
    const count = (s: string, cls: string): number => s.split(`class="${cls}"`).length - 1;

    // #then
    expect(count(weatherSvg('snow', seeded('a'), 1280, 350), 'wf')).toBe(WEATHER_PARTICLES);
    expect(count(weatherSvg('pollen', seeded('a'), 1280, 350), 'wd')).toBe(WEATHER_PARTICLES);
    expect(count(weatherSvg('fireflies', seeded('a'), 1280, 350), 'wb')).toBe(WEATHER_PARTICLES);
  });

  it('is deterministic for a seed and well-formed', () => {
    // #when
    const a = weatherSvg('leaves', seeded('d'), 1280, 350);

    // #then
    expect(a).toEqual(weatherSvg('leaves', seeded('d'), 1280, 350));
    expect(xmlProblems(`<svg>${a}</svg>`)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/sky.test.ts`
  - Expected: FAIL, because the module can't be resolved.

- [ ] **Step 3: Implement `src/profile/sky.ts`.**

```ts
import type { Zone } from '../lib/types';
import { moonIllumination, moonPhase } from '../orchard/atmosphere';
import { mixColor, PALETTE, SEASON_STYLE, SKY, type Season } from '../orchard/seasons';
import { WEATHER_STYLES, type WeatherKind } from '../orchard/weather';
import { escapeXml, hex, phaseFor, round, type Mode } from './svg';

export const WEATHER_PARTICLES = 40;
const MOON_DARK = '#0d1a33';
const MOON_LIT = '#eaf2ff';

export const WEATHER_CSS =
  '.wf{animation:fall linear infinite}@keyframes fall{0%{transform:translate(0,0);opacity:0}15%,85%{opacity:1}100%{transform:translate(var(--dx),var(--dy));opacity:0}}' +
  '.wd{animation:drift ease-in-out infinite alternate}@keyframes drift{to{transform:translate(var(--dx),var(--dy))}}' +
  '.wb{animation:blink ease-in-out infinite alternate}@keyframes blink{from{opacity:.15}to{opacity:1}}';

export function skyDefs(mode: Mode): string {
  const sky = SKY[phaseFor(mode)];
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(sky.top)}"/><stop offset="1" stop-color="${hex(sky.bottom)}"/></linearGradient></defs>`;
}

export function skyRect(width: number, height: number): string {
  return `<rect width="${width}" height="${height}" rx="12" fill="url(#sky)"/>`;
}

export function treeColor(zone: Zone, season: Season): string {
  const s = SEASON_STYLE[season];
  return hex(mixColor(PALETTE[zone], s.tint, s.mix));
}

export function moonPath(phase: number, cx: number, cy: number, r: number): string {
  const lit = moonIllumination(phase);
  if (lit < 0.01) return '';
  const waxing = phase < 0.5;
  const rx = r * Math.abs(1 - 2 * lit);
  const litSweep = waxing ? 1 : 0;
  const termSweep = (lit < 0.5) === waxing ? 0 : 1;
  const top = `${round(cx)} ${round(cy - r)}`;
  const bottom = `${round(cx)} ${round(cy + r)}`;
  return `M${top}A${round(r)} ${round(r)} 0 0 ${litSweep} ${bottom}A${round(rx)} ${round(r)} 0 0 ${termSweep} ${top}Z`;
}

export function moonSvg(date: Date, cx: number, cy: number, r: number): string {
  const d = moonPath(moonPhase(date), cx, cy, r);
  const lit = d ? `<path d="${d}" fill="${MOON_LIT}" opacity="0.9"/>` : '';
  return `<g class="moon"><circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${MOON_DARK}"/>${lit}</g>`;
}

export function weatherSvg(kind: WeatherKind, rng: () => number, width: number, groundY: number, count = WEATHER_PARTICLES): string {
  const style = WEATHER_STYLES[kind];
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const glyph = style.glyphs[Math.floor(rng() * style.glyphs.length)];
    const color = hex(mixColor(style.far, style.near, rng()));
    const x = rng() * width;
    const dur = 9 + rng() * 9;
    const delay = -rng() * dur;
    const dx = (rng() - 0.5) * 80 * style.sway;
    let cls: string;
    let y: number;
    let dy: number;
    if (style.blink) {
      cls = 'wb';
      y = groundY * (0.45 + rng() * 0.5);
      dy = 0;
    } else if (style.fall >= 0.3) {
      cls = 'wf';
      y = rng() * groundY * 0.8;
      dy = groundY - y;
    } else {
      cls = 'wd';
      y = rng() * groundY * 0.9;
      dy = (rng() - 0.5) * 30;
    }
    parts.push(
      `<text class="${cls}" x="${round(x)}" y="${round(y)}" fill="${color}" style="--dx:${round(dx)}px;--dy:${round(dy)}px;animation-duration:${round(dur)}s;animation-delay:${round(delay)}s">${escapeXml(glyph)}</text>`,
    );
  }
  return `<g font-size="12">${parts.join('')}</g>`;
}
```

- [ ] **Step 4: Run the tests.**
  - Run: `npx vitest run tests/unit/profile/sky.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add src/profile/sky.ts tests/unit/profile/sky.test.ts
git commit -m "feat(profile): orchard skies, seasonal weather and the real moon phase in SVG

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The banner

**Files:**
- Modify: `src/orchard/ground.ts`. Change `const PATH_COLOR` to `export const PATH_COLOR`.
- Create: `src/profile/banner.ts`
- Test: `tests/unit/profile/banner.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4; `walkOrder` from `src/orchard/spiral.ts`; `seasonFor`, `SKY` from `src/orchard/seasons.ts`; `weatherFor`; `PATH_COLOR` from `ground.ts`; `PALETTE`.
- Produces:
  - `BANNER_W = 1280`, `BANNER_H = 400`, `GROUND_Y = 350`, `BANNER_GLYPHS = 700`, `BANNER_MARGIN = 40`
  - `bannerLayout(input: ProfileInput): { id: string; x: number; scale: number; art: TreeArt }[]`, in `walkOrder`
  - `bannerSvg(input: ProfileInput, mode: Mode): string`

- [ ] **Step 1: Write the failing tests** in `tests/unit/profile/banner.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { walkOrder } from '../../../src/orchard/spiral';
import { BANNER_MARGIN, BANNER_W, bannerLayout, bannerSvg } from '../../../src/profile/banner';
import { PROFILE_BANNER_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const LINES = [15_000, 35_000, 41_000, 42_000, 56_000, 270_000, 288_000, 327_000];
const orchard = (extra: Partial<Overview> = {}) =>
  fixtureOverview(
    [
      ...LINES.map((lines, i) => fixtureProject(`p${i}`, { lines, firstCommit: { t: 1_700_000_000 + i, m: 'init' }, zone: i === 0 ? 'vault' : 'grove' })),
      fixtureProject('sprout', { status: 'seedling', firstCommit: null }),
    ],
    extra,
  );

describe('bannerLayout', () => {
  it('places the trees left to right in walk order, inside the margins', () => {
    // #given
    const input = fixtureInput(orchard());

    // #when
    const layout = bannerLayout(input);

    // #then
    expect(layout.map((t) => t.id)).toEqual(walkOrder(input.overview.projects).map((i) => input.overview.projects[i].entry.id));
    expect(layout.map((t) => t.x)).toEqual([...layout.map((t) => t.x)].sort((a, b) => a - b));
    for (const t of layout) {
      expect(t.x - t.art.radius * t.scale).toBeGreaterThanOrEqual(BANNER_MARGIN - 0.5);
      expect(t.x + t.art.radius * t.scale).toBeLessThanOrEqual(BANNER_W - BANNER_MARGIN + 0.5);
    }
  });

  it('still fits when the orchard has many trees', () => {
    // #given
    const many = fixtureOverview(Array.from({ length: 14 }, (_, i) => fixtureProject(`m${i}`, { lines: 300_000, firstCommit: { t: i, m: 'x' } })));

    // #when
    const layout = bannerLayout(fixtureInput(many));

    // #then
    expect(layout[0].x - layout[0].art.radius * layout[0].scale).toBeGreaterThanOrEqual(BANNER_MARGIN - 0.5);
    expect(layout[13].x + layout[13].art.radius * layout[13].scale).toBeLessThanOrEqual(BANNER_W - BANNER_MARGIN + 0.5);
  });
});

describe('bannerSvg', () => {
  it('is well-formed and within budget in both modes', () => {
    // #given
    const input = fixtureInput(orchard());

    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = bannerSvg(input, mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_BANNER_BUDGET);
    }
  });

  it('is identical for the same data and date', () => {
    // #then
    expect(bannerSvg(fixtureInput(orchard()), 'day')).toEqual(bannerSvg(fixtureInput(orchard()), 'day'));
  });

  it('shows the moon only at night', () => {
    // #given
    const input = fixtureInput(orchard());

    // #then
    expect(bannerSvg(input, 'night')).toContain('<g class="moon">');
    expect(bannerSvg(input, 'day')).not.toContain('<g class="moon">');
  });

  it('brings fireflies on summer nights and snow in winter', () => {
    // #then
    expect(bannerSvg(fixtureInput(orchard(), { date: '2026-07-15T06:17:00Z' }), 'night')).toContain('class="wb"');
    expect(bannerSvg(fixtureInput(orchard(), { date: '2026-01-15T06:17:00Z' }), 'day')).toContain('class="wf"');
  });

  it('draws the golden anomaly only when the orchard has one', () => {
    // #given
    const anomaly = { char: 'I', projectId: 'p3', message: 'Initial commit', date: '2025-10-09T20:37:38.000Z', glyphIndex: 42 };

    // #then
    expect(bannerSvg(fixtureInput(orchard({ anomaly })), 'day')).toContain('class="anomaly"');
    expect(bannerSvg(fixtureInput(orchard()), 'day')).not.toContain('class="anomaly"');
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/banner.test.ts`
  - Expected: FAIL, because `src/profile/banner` can't be resolved.

- [ ] **Step 3: Implement.** Make `PATH_COLOR` exported in `src/orchard/ground.ts`, then write `src/profile/banner.ts`:

```ts
import { seeded } from '../lib/prng';
import { PATH_COLOR } from '../orchard/ground';
import { PALETTE, SKY, seasonFor } from '../orchard/seasons';
import { walkOrder } from '../orchard/spiral';
import { weatherFor } from '../orchard/weather';
import type { ProfileInput } from './input';
import { moonSvg, skyDefs, skyRect, treeColor, weatherSvg, WEATHER_CSS } from './sky';
import { dateKey, hex, phaseFor, svgDocument, type Mode } from './svg';
import { BREEZE_CSS, GLYPH_WORLD, treeArt, treeSvg, type TreeArt } from './tree-art';

export const BANNER_W = 1280;
export const BANNER_H = 400;
export const GROUND_Y = 350;
export const BANNER_GLYPHS = 700;
export const BANNER_MARGIN = 40;
const GAP = 24;
const TALLEST = 0.7 * BANNER_H;
const GUST_TRAVEL_SECONDS = 3;
const PATH_STEP = 14;

export interface BannerTree {
  id: string;
  x: number;
  scale: number;
  art: TreeArt;
}

export function bannerLayout(input: ProfileInput): BannerTree[] {
  const { projects, anomaly } = input.overview;
  const key = dateKey(input.date);
  const trees = walkOrder(projects).map((i) => {
    const p = projects[i];
    const index = anomaly?.projectId === p.entry.id ? anomaly.glyphIndex : null;
    return { id: p.entry.id, art: treeArt(p, BANNER_GLYPHS, index, key, 'banner') };
  });
  if (trees.length === 0) return [];
  const widths = trees.map((t) => 2 * Math.max(t.art.radius, 0.5));
  const span = widths.reduce((n, w) => n + w, 0);
  const room = BANNER_W - 2 * BANNER_MARGIN - GAP * (trees.length - 1);
  const maxHeight = Math.max(1, ...trees.map((t) => t.art.height));
  const scale = Math.min(TALLEST / maxHeight, room / span);
  let cursor = (BANNER_W - (span * scale + GAP * (trees.length - 1))) / 2;
  return trees.map((t, i) => {
    const x = cursor + (widths[i] * scale) / 2;
    cursor += widths[i] * scale + GAP;
    return { id: t.id, x, scale, art: t.art };
  });
}

function pathDots(): string {
  const dots: string[] = [];
  for (let x = BANNER_MARGIN; x <= BANNER_W - BANNER_MARGIN; x += PATH_STEP) dots.push(`<text x="${x}" y="${GROUND_Y + 10}">·</text>`);
  return `<g fill="${hex(PATH_COLOR)}" opacity="0.6" font-size="12" text-anchor="middle">${dots.join('')}</g>`;
}

export function bannerSvg(input: ProfileInput, mode: Mode): string {
  const { overview, date } = input;
  const season = seasonFor(date);
  const phase = phaseFor(mode);
  const byId = new Map(overview.projects.map((p) => [p.entry.id, p]));
  const trees = bannerLayout(input)
    .map((t) => {
      const p = byId.get(t.id)!;
      const at = {
        x: t.x,
        baseY: GROUND_Y,
        scale: t.scale,
        color: treeColor(p.entry.zone, season),
        fontSize: Math.max(5, GLYPH_WORLD * t.scale),
        delay: (t.x / BANNER_W) * GUST_TRAVEL_SECONDS,
      };
      return treeSvg(t.art, at, overview.anomaly?.projectId === t.id ? overview.anomaly.char : null);
    })
    .join('');
  const weather = weatherSvg(weatherFor(season, phase), seeded(dateKey(date), mode, 'weather'), BANNER_W, GROUND_Y);
  const body = [
    skyDefs(mode),
    skyRect(BANNER_W, BANNER_H),
    mode === 'night' ? moonSvg(date, BANNER_W - 90, 70, 22) : '',
    `<line x1="0" y1="${GROUND_Y}" x2="${BANNER_W}" y2="${GROUND_Y}" stroke="${hex(PALETTE.ground)}" stroke-opacity="0.5"/>`,
    pathDots(),
    `<g opacity="${SKY[phase].brightness}">${trees}</g>`,
    weather,
    `<text x="${BANNER_MARGIN}" y="${BANNER_H - 16}" fill="#cfe9ff" opacity="0.8" font-size="14" letter-spacing="4">orchurate</text>`,
  ].join('');
  return svgDocument({
    width: BANNER_W,
    height: BANNER_H,
    title: `The orchurate orchard on a ${season} ${mode}`,
    fontBase64: input.fontBase64,
    css: BREEZE_CSS + WEATHER_CSS,
    body,
  });
}
```

- [ ] **Step 4: Run the tests, the type check and the orchard tests that import `ground.ts`.**
  - Run: `npx vitest run tests/unit/profile tests/unit/orchard && npx tsc --noEmit -p .`
  - Expected: all pass. If the banner exceeds its budget, report the measured size. Do not raise the budget.

- [ ] **Step 5: Commit.**

```bash
git add src/orchard/ground.ts src/profile/banner.ts tests/unit/profile/banner.test.ts
git commit -m "feat(profile): the banner, the whole orchard in walk order with breeze, weather and moon

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Today's fruit and the project tiles

**Files:**
- Modify: `src/orchard/tree-builder.ts`. Change `const MAX_HEIGHT` to `export const MAX_HEIGHT`.
- Create: `src/profile/fruit.ts`, `src/profile/tile.ts`
- Test: `tests/unit/profile/fruit.test.ts`, `tests/unit/profile/tile.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4; `commitsOf` from `src/profile/input.ts`; `MAX_HEIGHT`; `PALETTE.amber`.
- Produces:
  - `FRUIT_DAYS = 30`, `SAP_DAYS = 14`, `FRUIT_MESSAGE_MAX = 60`
  - `newestWithin(commits: CommitRecord[], date: Date, days: number): CommitRecord | null`
  - `fruitFor(commits, date): { message: string; t: number } | null`
  - `hasSap(commits, date): boolean`
  - `TILE_W = 400`, `TILE_H = 300`, `TILE_GLYPHS = 900`, `TAGLINE_MAX = 48`
  - `tileSvg(input: ProfileInput, project: OverviewProject, mode: Mode): string`

- [ ] **Step 1: Write the failing tests.**

`tests/unit/profile/fruit.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { fruitFor, hasSap, newestWithin } from '../../../src/profile/fruit';

const DAY = 86_400;
const now = new Date('2026-07-15T06:17:00Z');
const t0 = now.getTime() / 1000;
const commit = (daysAgo: number, m = 'msg') => ({ t: t0 - daysAgo * DAY, m, a: 1, d: 0, f: [] });

describe('fruit', () => {
  it('picks the newest commit inside the window, ignoring the future', () => {
    // #then
    expect(newestWithin([commit(3, 'old'), commit(1, 'new'), commit(-1, 'future')], now, 30)?.m).toBe('new');
  });

  it('excludes a commit exactly at the window edge', () => {
    // #then
    expect(newestWithin([commit(30)], now, 30)).toBeNull();
    expect(newestWithin([commit(29.99)], now, 30)).not.toBeNull();
  });

  it('cuts the fruit message at 60 characters', () => {
    // #then
    expect(Array.from(fruitFor([commit(1, 'x'.repeat(90))], now)!.message)).toHaveLength(60);
  });

  it('bears no fruit after 30 quiet days', () => {
    // #then
    expect(fruitFor([commit(31)], now)).toBeNull();
  });

  it('runs sap only for a commit within 14 days', () => {
    // #then
    expect(hasSap([commit(13)], now)).toBe(true);
    expect(hasSap([commit(15)], now)).toBe(false);
  });
});
```

`tests/unit/profile/tile.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { tileSvg } from '../../../src/profile/tile';
import { PROFILE_TILE_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const now = new Date('2026-07-15T06:17:00Z').getTime() / 1000;
const recent = (daysAgo: number, m: string) => [{ t: now - daysAgo * 86_400, m, a: 3, d: 1, f: [] }];
const tile = (p = fixtureProject('kept'), mode: 'day' | 'night' = 'day'): string => tileSvg(fixtureInput(fixtureOverview([p])), p, mode);

describe('tileSvg', () => {
  it('is well-formed and within budget in both modes', () => {
    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = tile(fixtureProject('kept', { lines: 330_000 }), mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_TILE_BUDGET);
    }
  });

  it('shows the name and the escaped, cut tagline', () => {
    // #when
    const svg = tile(fixtureProject('kept', { name: 'kept', tagline: `Tabs & <windows> ${'z'.repeat(60)}` }));

    // #then
    expect(svg).toContain('>kept</text>');
    expect(svg).toContain('Tabs &amp; &lt;windows&gt;');
    expect(svg).toContain('…</text>');
  });

  it('runs sap and hangs today’s fruit after a recent commit', () => {
    // #when
    const svg = tile(fixtureProject('kept', { commits: recent(2, 'feat: tidy <tabs> & more') }));

    // #then
    expect(svg).toContain('class="sap"');
    expect(svg).toContain('class="fruit"');
    expect(svg).toContain('feat: tidy &lt;tabs&gt; &amp; more');
  });

  it('bears fruit but no sap between 14 and 30 days', () => {
    // #when
    const svg = tile(fixtureProject('kept', { commits: recent(20, 'fix: something') }));

    // #then
    expect(svg).not.toContain('class="sap"');
    expect(svg).toContain('class="fruit"');
  });

  it('labels a seedling and gives it neither sap nor fruit', () => {
    // #when
    const svg = tile(fixtureProject('sprout', { status: 'seedling', commits: recent(1, 'feat: first'), firstCommit: null }));

    // #then
    expect(svg).toContain('>seedling</text>');
    expect(svg).not.toContain('class="sap"');
    expect(svg).not.toContain('class="fruit"');
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/fruit.test.ts tests/unit/profile/tile.test.ts`
  - Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.** Export `MAX_HEIGHT` in `src/orchard/tree-builder.ts`, then write the two modules.

`src/profile/fruit.ts`:

```ts
import type { CommitRecord } from '../lib/types';
import { cut } from './svg';

export const FRUIT_DAYS = 30;
export const SAP_DAYS = 14;
export const FRUIT_MESSAGE_MAX = 60;
const DAY_SECONDS = 86_400;

export function newestWithin(commits: CommitRecord[], date: Date, days: number): CommitRecord | null {
  const now = date.getTime() / 1000;
  const from = now - days * DAY_SECONDS;
  let best: CommitRecord | null = null;
  for (const c of commits) {
    if (c.t > from && c.t <= now && (best === null || c.t > best.t)) best = c;
  }
  return best;
}

export function fruitFor(commits: CommitRecord[], date: Date): { message: string; t: number } | null {
  const c = newestWithin(commits, date, FRUIT_DAYS);
  return c ? { message: cut(c.m, FRUIT_MESSAGE_MAX), t: c.t } : null;
}

export function hasSap(commits: CommitRecord[], date: Date): boolean {
  return newestWithin(commits, date, SAP_DAYS) !== null;
}
```

`src/profile/tile.ts`:

```ts
import type { OverviewProject } from '../lib/types';
import { seeded } from '../lib/prng';
import { PALETTE, SKY, seasonFor } from '../orchard/seasons';
import { MAX_HEIGHT } from '../orchard/tree-builder';
import { fruitFor, hasSap } from './fruit';
import { commitsOf, type ProfileInput } from './input';
import { skyDefs, skyRect, treeColor } from './sky';
import { cut, dateKey, escapeXml, hex, phaseFor, round, svgDocument, type Mode } from './svg';
import { BREEZE_CSS, GLYPH_WORLD, toScreen, treeArt, treeSvg, type Placement } from './tree-art';

export const TILE_W = 400;
export const TILE_H = 300;
export const TILE_GLYPHS = 900;
export const TAGLINE_MAX = 48;
const BASE_Y = 220;
const TREE_HEIGHT_PX = 190;
const TREE_WIDTH_PX = 360;
const CENTER = TILE_W / 2;
const AMBER = hex(PALETTE.amber);
const SAP_CSS = '.sap{animation:sap 4s linear infinite}@keyframes sap{from{stroke-dashoffset:8}to{stroke-dashoffset:-100}}';

export function tileSvg(input: ProfileInput, project: OverviewProject, mode: Mode): string {
  const key = dateKey(input.date);
  const id = project.entry.id;
  const season = seasonFor(input.date);
  const art = treeArt(project, TILE_GLYPHS, null, key, 'tile');
  const scale = Math.min(TREE_HEIGHT_PX / MAX_HEIGHT, TREE_WIDTH_PX / (2 * Math.max(art.radius, 0.5)));
  const at: Placement = { x: CENTER, baseY: BASE_Y, scale, color: treeColor(project.entry.zone, season), fontSize: Math.max(5, GLYPH_WORLD * scale), delay: 0 };
  const commits = commitsOf(input, project);
  const sap = !art.seedling && hasSap(commits, input.date);
  const fruit = art.seedling ? null : fruitFor(commits, input.date);

  const parts = [
    skyDefs(mode),
    skyRect(TILE_W, TILE_H),
    `<line x1="40" y1="${BASE_Y}" x2="${TILE_W - 40}" y2="${BASE_Y}" stroke="${hex(PALETTE.ground)}" stroke-opacity="0.5"/>`,
    `<g opacity="${SKY[phaseFor(mode)].brightness}">${treeSvg(art, at)}</g>`,
  ];
  if (sap) {
    const top = toScreen(at, { x: art.trunkTop[0], y: art.trunkTop[1] });
    parts.push(
      `<line class="sap" x1="${CENTER}" y1="${BASE_Y}" x2="${round(top.x)}" y2="${round(top.y)}" stroke="${AMBER}" stroke-width="2" stroke-linecap="round" pathLength="100" stroke-dasharray="8 100"/>`,
    );
  }
  if (fruit && art.twigs.length > 0) {
    const rng = seeded(key, id, 'fruit');
    const twig = art.twigs[Math.floor(rng() * art.twigs.length)];
    const s = toScreen(at, { x: twig[0], y: twig[1] });
    parts.push(`<text class="fruit" x="${round(s.x)}" y="${round(s.y)}" fill="${AMBER}" font-size="12" text-anchor="middle">●</text>`);
  }
  parts.push(
    `<g text-anchor="middle">`,
    `<text x="${CENTER}" y="244" fill="#eaf6ff" font-size="15">${escapeXml(project.entry.name)}</text>`,
    `<text x="${CENTER}" y="264" fill="#9fc3d9" font-size="11">${escapeXml(cut(project.entry.tagline, TAGLINE_MAX))}</text>`,
    art.seedling
      ? `<text x="${CENTER}" y="286" fill="#9fc3d9" font-size="10">seedling</text>`
      : fruit
        ? `<text x="${CENTER}" y="286" font-size="10"><tspan fill="${AMBER}">● </tspan><tspan fill="#cfe2ee">${escapeXml(fruit.message)}</tspan></text>`
        : '',
    `</g>`,
  );
  return svgDocument({
    width: TILE_W,
    height: TILE_H,
    title: `${project.entry.name}: ${project.entry.tagline}`,
    fontBase64: input.fontBase64,
    css: BREEZE_CSS + SAP_CSS,
    body: parts.join(''),
  });
}
```

- [ ] **Step 4: Run the tests and the type check.**
  - Run: `npx vitest run tests/unit/profile tests/unit/orchard && npx tsc --noEmit -p .`
  - Expected: all pass.

- [ ] **Step 5: Commit.**

```bash
git add src/orchard/tree-builder.ts src/profile/fruit.ts src/profile/tile.ts tests/unit/profile
git commit -m "feat(profile): a tile per project with sap and today's fruit

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Growth rings

**Files:**
- Create: `src/profile/rings.ts`
- Test: `tests/unit/profile/rings.test.ts`

**Interfaces:**
- Consumes: `Totals.years` (Task 1); Task 2 and Task 4 helpers.
- Produces:
  - `RINGS_SIZE = 300`, `RING_MAX_R = 115`
  - `yearTotals(projects: OverviewProject[]): Map<number, number>`
  - `interface Ring { year: number; count: number; r: number; width: number }`
  - `ringLayout(totals: Map<number, number>): Ring[]`, oldest innermost
  - `ringsSvg(input: ProfileInput, mode: Mode): string`

- [ ] **Step 1: Write the failing tests** in `tests/unit/profile/rings.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { RING_MAX_R, ringLayout, ringsSvg, yearTotals } from '../../../src/profile/rings';
import { PROFILE_RINGS_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const orchard = () =>
  fixtureOverview([
    fixtureProject('a', { years: { '2024': 10, '2025': 40 } }),
    fixtureProject('b', { years: { '2025': 60, '2026': 25 } }),
  ]);

describe('rings', () => {
  it('sums commits per year across projects', () => {
    // #then
    expect([...yearTotals(orchard().projects)]).toEqual([
      [2024, 10],
      [2025, 100],
      [2026, 25],
    ]);
  });

  it('puts the oldest year innermost, with widths from 2 to 12 by count', () => {
    // #when
    const rings = ringLayout(new Map([[2024, 10], [2025, 100], [2026, 25]]));

    // #then
    expect(rings.map((r) => r.year)).toEqual([2024, 2025, 2026]);
    expect(rings[0].r).toBeLessThan(rings[1].r);
    expect(rings[1].width).toBeCloseTo(12);
    expect(rings[0].width).toBeCloseTo(3);
  });

  it('shrinks to fit when there are many years', () => {
    // #when
    const rings = ringLayout(new Map(Array.from({ length: 30 }, (_, i) => [1997 + i, 100] as [number, number])));

    // #then
    const last = rings[rings.length - 1];
    expect(last.r + last.width / 2).toBeLessThanOrEqual(RING_MAX_R + 0.01);
  });

  it('animates only the current year and captions the totals', () => {
    // #when
    const svg = ringsSvg(fixtureInput(orchard(), { date: '2026-07-15T06:17:00Z' }), 'day');

    // #then
    expect(svg.split('class="grow"').length - 1).toBe(1);
    expect(svg).toContain('>135 commits · 3 years</text>');
  });

  it('is well-formed and within budget, even with no history', () => {
    // #given
    const empty = fixtureInput(fixtureOverview([fixtureProject('a')]));

    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = ringsSvg(fixtureInput(orchard()), mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_RINGS_BUDGET);
    }
    expect(xmlProblems(ringsSvg(empty, 'day'))).toEqual([]);
    expect(ringsSvg(empty, 'day')).toContain('>0 commits · 0 years</text>');
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/rings.test.ts`
  - Expected: FAIL, because the module can't be resolved.

- [ ] **Step 3: Implement `src/profile/rings.ts`.**

```ts
import type { OverviewProject } from '../lib/types';
import { PALETTE } from '../orchard/seasons';
import type { ProfileInput } from './input';
import { skyDefs, skyRect } from './sky';
import { hex, round, svgDocument, type Mode } from './svg';

export const RINGS_SIZE = 300;
export const RING_MAX_R = 115;
const CX = 150;
const CY = 135;
const INNER = 10;
const GAP = 2;
const GROW_CSS = '.grow{animation:grow 6s ease-out 1 both}@keyframes grow{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}';

export interface Ring {
  year: number;
  count: number;
  r: number;
  width: number;
}

export function yearTotals(projects: OverviewProject[]): Map<number, number> {
  const sums = new Map<number, number>();
  for (const p of projects) {
    for (const [year, n] of Object.entries(p.totals.years ?? {})) sums.set(Number(year), (sums.get(Number(year)) ?? 0) + n);
  }
  return new Map([...sums].sort((a, b) => a[0] - b[0]));
}

export function ringLayout(totals: Map<number, number>): Ring[] {
  const years = [...totals.keys()].sort((a, b) => a - b);
  if (years.length === 0) return [];
  const max = Math.max(1, ...totals.values());
  const widths = years.map((y) => 2 + (10 * (totals.get(y) ?? 0)) / max);
  const needed = widths.reduce((n, w) => n + w + GAP, 0) - GAP;
  const k = Math.min(1, (RING_MAX_R - INNER) / needed);
  let edge = INNER;
  return years.map((year, i) => {
    const width = widths[i] * k;
    const ring = { year, count: totals.get(year) ?? 0, r: edge + width / 2, width };
    edge += width + GAP * k;
    return ring;
  });
}

export function ringsSvg(input: ProfileInput, mode: Mode): string {
  const totals = yearTotals(input.overview.projects);
  const rings = ringLayout(totals);
  const current = input.date.getUTCFullYear();
  const commits = [...totals.values()].reduce((n, c) => n + c, 0);
  const colors = [hex(PALETTE.grove), hex(PALETTE.groveNear)];
  const circles = rings
    .map((ring, i) => {
      const grow = ring.year === current ? ' class="grow" pathLength="100" stroke-dasharray="100"' : '';
      return `<circle${grow} cx="${CX}" cy="${CY}" r="${round(ring.r)}" fill="none" stroke="${colors[i % 2]}" stroke-opacity="0.85" stroke-width="${round(ring.width)}"/>`;
    })
    .join('');
  const caption = `${commits.toLocaleString('en-US')} ${commits === 1 ? 'commit' : 'commits'} · ${rings.length} ${rings.length === 1 ? 'year' : 'years'}`;
  return svgDocument({
    width: RINGS_SIZE,
    height: RINGS_SIZE,
    title: `Growth rings: ${caption}`,
    fontBase64: input.fontBase64,
    css: GROW_CSS,
    body: `${skyDefs(mode)}${skyRect(RINGS_SIZE, RINGS_SIZE)}<g transform="rotate(-90 ${CX} ${CY})">${circles}</g><text x="${CX}" y="280" fill="#cfe9ff" font-size="12" text-anchor="middle">${caption}</text>`,
  });
}
```

- [ ] **Step 4: Run the tests.**
  - Run: `npx vitest run tests/unit/profile/rings.test.ts && npx tsc --noEmit -p .`
  - Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add src/profile/rings.ts tests/unit/profile/rings.test.ts
git commit -m "feat(profile): growth rings, one per year of commits, this year's drawing itself

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: The weekly line and the generated block

**Files:**
- Create: `src/profile/week.ts`, `src/profile/block.ts`
- Test: `tests/unit/profile/week.test.ts`, `tests/unit/profile/block.test.ts`

**Interfaces:**
- Consumes: `commitsOf`, `ProfileInput`; `walkOrder`; `SITE_URL` from `src/lib/seo.ts`; `escapeXml`.
- Produces:
  - `WEEK_DAYS = 7`, `WEEK_MAX_ITEMS = 3`
  - `weekItems(input: ProfileInput): string[]`
  - `weekLine(input: ProfileInput): string`
  - `escapeMarkdown(s: string): string`
  - `PROFILE_URL = 'https://orchurate.com/profile/'`
  - `blockMarkdown(input: ProfileInput): string`

- [ ] **Step 1: Write the failing tests.**

`tests/unit/profile/week.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { escapeMarkdown, weekItems, weekLine } from '../../../src/profile/week';
import { fixtureInput, fixtureOverview, fixtureProject, fixtureSeed } from '../../helpers/profile-fixture';

const DATE = '2026-07-15T06:17:00Z';
const now = new Date(DATE).getTime() / 1000;
const c = (daysAgo: number, a: number, d: number) => ({ t: now - daysAgo * 86_400, m: 'x', a, d, f: [] });

describe('weekItems', () => {
  it('reports growth and pruning, largest change first', () => {
    // #given
    const o = fixtureOverview([
      fixtureProject('kept', { commits: [c(1, 300, 0), c(2, 20, 8)] }),
      fixtureProject('ehlo', { commits: [c(3, 10, 2_010)] }),
    ]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['ehlo was pruned by 2,000 lines', 'kept grew 312 lines']);
  });

  it('ignores commits outside the 7-day window and nets of zero', () => {
    // #given
    const o = fixtureOverview([fixtureProject('kept', { commits: [c(7, 500, 0), c(-1, 500, 0), c(1, 5, 5)] })]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual([]);
  });

  it('puts a sprouted project first, without a growth item', () => {
    // #given
    const o = fixtureOverview([
      fixtureProject('kept', { commits: [c(1, 50, 0)] }),
      fixtureProject('ehlo', { commits: [c(1, 900, 0)], firstCommit: { t: now - 2 * 86_400, m: 'init' } }),
    ]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['ehlo sprouted', 'kept grew 50 lines']);
  });

  it('keeps the seeds item and caps the line at three items', () => {
    // #given
    const o = fixtureOverview(
      ['a', 'b', 'c', 'd'].map((id, i) => fixtureProject(id, { commits: [c(1, 100 * (i + 1), 0)] })),
      { guestbook: [fixtureSeed('2026-07-14T00:00:00Z'), fixtureSeed('2026-07-13T00:00:00Z'), fixtureSeed('2026-06-01T00:00:00Z')] },
    );

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['d grew 400 lines', 'c grew 300 lines', '2 new seeds planted']);
  });

  it('uses the singular for one seed', () => {
    // #given
    const o = fixtureOverview([fixtureProject('a')], { guestbook: [fixtureSeed('2026-07-14T00:00:00Z')] });

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['1 new seed planted']);
  });
});

describe('weekLine', () => {
  it('joins the items after the label', () => {
    // #given
    const o = fixtureOverview([fixtureProject('kept', { commits: [c(1, 12, 0)] })]);

    // #then
    expect(weekLine(fixtureInput(o, { date: DATE }))).toBe('**This week in the orchard:** kept grew 12 lines');
  });

  it('calls a week without news a quiet week', () => {
    // #then
    expect(weekLine(fixtureInput(fixtureOverview([fixtureProject('kept')]), { date: DATE }))).toBe('**This week in the orchard:** a quiet week.');
  });

  it('escapes markdown and HTML in project names', () => {
    // #then
    expect(escapeMarkdown('my_*tool*<b>')).toBe('my\\_\\*tool\\*&lt;b&gt;');
  });
});
```

`tests/unit/profile/block.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { walkOrder } from '../../../src/orchard/spiral';
import { blockMarkdown } from '../../../src/profile/block';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const orchard = () =>
  fixtureOverview([
    fixtureProject('kept', { firstCommit: { t: 30, m: 'x' }, tagline: 'Tabs & "quotes" <tidy>' }),
    fixtureProject('ehlo', { firstCommit: { t: 10, m: 'x' } }),
    fixtureProject('vaulted', { zone: 'vault', firstCommit: { t: 20, m: 'x' } }),
  ]);

describe('blockMarkdown', () => {
  it('starts with the weekly line and lays the tiles out in walk order, two per row', () => {
    // #given
    const input = fixtureInput(orchard());

    // #when
    const md = blockMarkdown(input);

    // #then
    const ids = [...md.matchAll(/tree-([\w-]+)-day\.svg/g)].map((m) => m[1]);
    expect(md.split('\n')[0]).toMatch(/^\*\*This week in the orchard:\*\*/);
    expect(ids).toEqual(walkOrder(input.overview.projects).map((i) => input.overview.projects[i].entry.id));
    expect(md.match(/<tr>/g)).toHaveLength(2);
  });

  it('links and draws only from orchurate.com, with a dark-mode source for every tile', () => {
    // #when
    const md = blockMarkdown(fixtureInput(orchard()));

    // #then
    const urls = [...md.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((m) => m[1]);
    expect(urls.every((u) => u.startsWith('https://orchurate.com/'))).toBe(true);
    expect(md.match(/prefers-color-scheme: dark/g)).toHaveLength(3);
    expect(md).toContain('href="https://orchurate.com/p/kept/"');
  });

  it('escapes alt text', () => {
    // #then
    expect(blockMarkdown(fixtureInput(orchard()))).toContain('alt="kept: Tabs &amp; &quot;quotes&quot; &lt;tidy&gt;"');
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/week.test.ts tests/unit/profile/block.test.ts`
  - Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 3: Implement.**

`src/profile/week.ts`:

```ts
import { commitsOf, type ProfileInput } from './input';
import { escapeXml } from './svg';

export const WEEK_DAYS = 7;
export const WEEK_MAX_ITEMS = 3;
const DAY_SECONDS = 86_400;
const LABEL = '**This week in the orchard:**';

export function escapeMarkdown(s: string): string {
  return escapeXml(s).replace(/[\\`*_[\]]/g, (c) => `\\${c}`);
}

export function weekItems(input: ProfileInput): string[] {
  const now = input.date.getTime() / 1000;
  const from = now - WEEK_DAYS * DAY_SECONDS;
  const inWeek = (t: number): boolean => t > from && t <= now;
  const sprouted: string[] = [];
  const changes: { text: string; size: number }[] = [];
  for (const p of input.overview.projects) {
    const name = escapeMarkdown(p.entry.name);
    if (p.firstCommit && inWeek(p.firstCommit.t)) {
      sprouted.push(`${name} sprouted`);
      continue;
    }
    const net = commitsOf(input, p)
      .filter((c) => inWeek(c.t))
      .reduce((n, c) => n + c.a - c.d, 0);
    if (net > 0) changes.push({ text: `${name} grew ${net.toLocaleString('en-US')} lines`, size: net });
    if (net < 0) changes.push({ text: `${name} was pruned by ${(-net).toLocaleString('en-US')} lines`, size: -net });
  }
  changes.sort((a, b) => b.size - a.size);
  const seeds = input.overview.guestbook.filter((s) => inWeek(Date.parse(s.createdAt) / 1000)).length;
  const seedItem = seeds === 0 ? [] : [`${seeds} new ${seeds === 1 ? 'seed' : 'seeds'} planted`];
  const projectItems = [...sprouted, ...changes.map((c) => c.text)].slice(0, WEEK_MAX_ITEMS - seedItem.length);
  return [...projectItems, ...seedItem];
}

export function weekLine(input: ProfileInput): string {
  const items = weekItems(input);
  return `${LABEL} ${items.length ? items.join(' · ') : 'a quiet week.'}`;
}
```

`src/profile/block.ts`:

```ts
import type { OverviewProject } from '../lib/types';
import { SITE_URL } from '../lib/seo';
import { walkOrder } from '../orchard/spiral';
import type { ProfileInput } from './input';
import { escapeXml } from './svg';
import { weekLine } from './week';

export const PROFILE_URL = `${SITE_URL}/profile/`;

function tileCell(p: OverviewProject): string {
  const id = encodeURIComponent(p.entry.id);
  const alt = escapeXml(`${p.entry.name}: ${p.entry.tagline}`);
  return (
    `<td><a href="${SITE_URL}/p/${id}/"><picture>` +
    `<source media="(prefers-color-scheme: dark)" srcset="${PROFILE_URL}tree-${id}-night.svg">` +
    `<img alt="${alt}" src="${PROFILE_URL}tree-${id}-day.svg" width="400">` +
    `</picture></a></td>`
  );
}

export function blockMarkdown(input: ProfileInput): string {
  const { projects } = input.overview;
  const cells = walkOrder(projects).map((i) => tileCell(projects[i]));
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(`<tr>${cells.slice(i, i + 2).join('')}</tr>`);
  return [weekLine(input), '', '<table>', ...rows, '</table>', ''].join('\n');
}
```

- [ ] **Step 4: Run the tests.**
  - Run: `npx vitest run tests/unit/profile && npx tsc --noEmit -p .`
  - Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add src/profile/week.ts src/profile/block.ts tests/unit/profile
git commit -m "feat(profile): the weekly line and the tile grid block for the README

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Write the profile in the build and the deploy

**Files:**
- Create: `src/profile/files.ts`, `scripts/profile.ts`
- Modify: `package.json` (scripts), `.github/workflows/deploy.yml`, `tests/unit/workflow.test.ts`
- Test: `tests/unit/profile/files.test.ts`

**Interfaces:**
- Consumes: `bannerSvg`, `tileSvg`, `ringsSvg`, `blockMarkdown`, `MODES`.
- Produces: `profileFiles(input: ProfileInput): { name: string; body: string }[]`. The script writes those files to `dist/profile/`.

- [ ] **Step 1: Write the failing tests.**

`tests/unit/profile/files.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { profileFiles } from '../../../src/profile/files';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

describe('profileFiles', () => {
  it('names a banner, rings and a tile per project in both modes, plus the block', () => {
    // #when
    const names = profileFiles(fixtureInput(fixtureOverview([fixtureProject('kept'), fixtureProject('ehlo')]))).map((f) => f.name);

    // #then
    expect(names.sort()).toEqual(
      [
        'banner-day.svg',
        'banner-night.svg',
        'block.md',
        'rings-day.svg',
        'rings-night.svg',
        'tree-ehlo-day.svg',
        'tree-ehlo-night.svg',
        'tree-kept-day.svg',
        'tree-kept-night.svg',
      ].sort(),
    );
  });
});
```

Append this to `describe('deploy workflow', …)` in `tests/unit/workflow.test.ts`, and widen the job type to `{ permissions?: …; 'timeout-minutes'?: number; steps?: { name?: string; run?: string }[] }`:

```ts
  it('draws the profile images after the share images and before the size budgets', () => {
    // #given
    const runs = (workflow.jobs.build.steps ?? []).map((s) => s.run ?? '');

    // #then
    const profile = runs.indexOf('npm run profile');
    expect(profile).toBeGreaterThan(runs.indexOf('npm run capture:og'));
    expect(profile).toBeLessThan(runs.indexOf('npm run check:size'));
  });
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `npx vitest run tests/unit/profile/files.test.ts tests/unit/workflow.test.ts`
  - Expected: FAIL. The module is missing, and the workflow has no `npm run profile` step (`indexOf` returns -1).

- [ ] **Step 3: Implement.**

`src/profile/files.ts`:

```ts
import { bannerSvg } from './banner';
import { blockMarkdown } from './block';
import type { ProfileInput } from './input';
import { ringsSvg } from './rings';
import { MODES } from './svg';
import { tileSvg } from './tile';

export function profileFiles(input: ProfileInput): { name: string; body: string }[] {
  const files: { name: string; body: string }[] = [];
  for (const mode of MODES) {
    files.push({ name: `banner-${mode}.svg`, body: bannerSvg(input, mode) });
    files.push({ name: `rings-${mode}.svg`, body: ringsSvg(input, mode) });
    for (const p of input.overview.projects) files.push({ name: `tree-${p.entry.id}-${mode}.svg`, body: tileSvg(input, p, mode) });
  }
  files.push({ name: 'block.md', body: blockMarkdown(input) });
  return files;
}
```

`scripts/profile.ts`:

```ts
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
```

In `package.json` `scripts`, add after `"capture:og"`:

```json
    "profile": "tsx scripts/profile.ts"
```

In `.github/workflows/deploy.yml`, insert between "Capture share images" and "Size budgets":

```yaml
      - name: Profile images
        run: npm run profile
```

- [ ] **Step 4: Run the unit tests, then the real pipeline locally.**
  - Run: `npx vitest run && npx tsc --noEmit -p .`
  - Expected: the whole suite passes.
  - Then run: `npm run build && npm run profile && npm run check:size && ls -la dist/profile`
  - Expected:
    - "Profile: 21 files…" (2 tiles per project + 2 banners + 2 rings + the block; 21 with today's 8 projects)
    - `Size budgets OK`
    - 21 files listed
  - Record the banner, largest tile and rings sizes in the ledger.

- [ ] **Step 5: Commit.**

```bash
git add src/profile/files.ts scripts/profile.ts package.json .github/workflows/deploy.yml tests/unit/profile/files.test.ts tests/unit/workflow.test.ts
git commit -m "feat(profile): draw the profile images and block in the daily deploy

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: The profile repo, local only

**Files:** all of these are new, in `~/GitHub/momentmaker/momentmaker/`:
- `README.md`
- `scripts/update-readme.mjs`
- `tests/update-readme.test.mjs`
- `.github/workflows/orchard.yml`

**Interfaces:**
- Consumes: the `https://orchurate.com/profile/block.md` format from Task 8. It holds no `<!--`, and every `href`, `src` and `srcset` is `https://orchurate.com/…`.
- Produces, from the script module:
  - `BLOCK_URL`, `START`, `END`, `MAX_BYTES`
  - `validateBlock(block: string): string`
  - `replaceBlock(readme: string, block: string): string`
  - `fetchBlock(fetchFn?, url?): Promise<string>`
  - `updateReadme(path: string, fetchFn?): Promise<boolean>`

- [ ] **Step 1: Create the folder and write the failing tests.**

```bash
mkdir -p ~/GitHub/momentmaker/momentmaker/scripts ~/GitHub/momentmaker/momentmaker/tests ~/GitHub/momentmaker/momentmaker/.github/workflows
cd ~/GitHub/momentmaker/momentmaker && git init -b main
```

`tests/update-readme.test.mjs`:

```js
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { END, MAX_BYTES, replaceBlock, START, updateReadme, validateBlock } from '../scripts/update-readme.mjs';

const BLOCK = '**This week in the orchard:** kept grew 12 lines\n\n<table><tr><td><a href="https://orchurate.com/p/kept/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://orchurate.com/profile/tree-kept-night.svg"><img alt="kept" src="https://orchurate.com/profile/tree-kept-day.svg"></picture></a></td></tr></table>\n';
const README = `# top\n\n${START}\nold\n${END}\n\nbottom\n`;
const fakeFetch = (status, body) => async () => ({ status, text: async () => body });

describe('replaceBlock', () => {
  it('replaces only what lies between the markers', () => {
    // #when
    const next = replaceBlock(README, BLOCK);

    // #then
    assert.ok(next.startsWith(`# top\n\n${START}\n\n**This week`));
    assert.ok(next.endsWith(`</table>\n\n${END}\n\nbottom\n`));
    assert.ok(!next.includes('old'));
  });

  it('is stable when run twice', () => {
    // #then
    assert.equal(replaceBlock(replaceBlock(README, BLOCK), BLOCK), replaceBlock(README, BLOCK));
  });

  it('refuses a README with missing, reversed or repeated markers', () => {
    // #then
    assert.throws(() => replaceBlock('# no markers\n', BLOCK), /missing the orchard markers/);
    assert.throws(() => replaceBlock(`${END}\n${START}\n`, BLOCK), /out of order/);
    assert.throws(() => replaceBlock(`${README}${START}\n${END}\n`, BLOCK), /more than one pair/);
  });
});

describe('validateBlock', () => {
  it('accepts a block that only points at orchurate.com', () => {
    // #then
    assert.equal(validateBlock(BLOCK), BLOCK);
  });

  it('rejects an empty or oversized block', () => {
    // #then
    assert.throws(() => validateBlock('  \n'), /empty/);
    assert.throws(() => validateBlock('x'.repeat(MAX_BYTES + 1)), /over/);
  });

  it('rejects scripts, iframes, comments and event handlers', () => {
    // #then
    assert.throws(() => validateBlock('<script>x</script>'), /script, iframe or comment/);
    assert.throws(() => validateBlock('<iframe src="https://orchurate.com/"></iframe>'), /script, iframe or comment/);
    assert.throws(() => validateBlock('<!-- orchard:end -->'), /script, iframe or comment/);
    assert.throws(() => validateBlock('<img src="https://orchurate.com/a.svg" onerror="x">'), /event handler/);
  });

  it('rejects links and images that leave orchurate.com, however they are written', () => {
    // #then
    assert.throws(() => validateBlock('<a href="https://evil.example/">x</a>'), /outside orchurate\.com/);
    assert.throws(() => validateBlock("<img src='https://evil.example/a.svg'>"), /double-quoted/);
    assert.throws(() => validateBlock('[x](https://evil.example/)'), /outside orchurate\.com/);
  });
});

describe('updateReadme', () => {
  it('writes the README when the block changed and leaves it alone when not', async () => {
    // #given
    const dir = await mkdtemp(join(tmpdir(), 'profile-'));
    const path = join(dir, 'README.md');
    await writeFile(path, README);

    // #when
    const first = await updateReadme(path, fakeFetch(200, BLOCK));
    const second = await updateReadme(path, fakeFetch(200, BLOCK));

    // #then
    assert.equal(first, true);
    assert.equal(second, false);
    assert.ok((await readFile(path, 'utf8')).includes('kept grew 12 lines'));
  });

  it('fails on a bad response and leaves the README untouched', async () => {
    // #given
    const dir = await mkdtemp(join(tmpdir(), 'profile-'));
    const path = join(dir, 'README.md');
    await writeFile(path, README);

    // #when
    await assert.rejects(updateReadme(path, fakeFetch(404, 'Not Found')), /returned 404/);

    // #then
    assert.equal(await readFile(path, 'utf8'), README);
  });
});
```

- [ ] **Step 2: Run them and watch them fail.**
  - Run: `cd ~/GitHub/momentmaker/momentmaker && node --test`
  - Expected: FAIL, because `scripts/update-readme.mjs` can't be found.

- [ ] **Step 3: Implement `scripts/update-readme.mjs`.**

```js
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const BLOCK_URL = 'https://orchurate.com/profile/block.md';
export const START = '<!-- orchard:start -->';
export const END = '<!-- orchard:end -->';
export const MAX_BYTES = 8 * 1024;
const ALLOWED = 'https://orchurate.com/';
const TIMEOUT_MS = 20_000;

export function validateBlock(block) {
  const bytes = Buffer.byteLength(block, 'utf8');
  if (block.trim() === '') throw new Error('block is empty');
  if (bytes > MAX_BYTES) throw new Error(`block is ${bytes} bytes, over the ${MAX_BYTES} byte limit`);
  if (/<script|<iframe|<!--/i.test(block)) throw new Error('block contains a script, iframe or comment');
  if (/\son[a-z]+\s*=/i.test(block)) throw new Error('block contains an event handler attribute');
  if (/\b(?:href|src|srcset)\s*=\s*(?!")/i.test(block)) throw new Error('block has an href, src or srcset that is not double-quoted');
  for (const m of block.matchAll(/\b(href|src|srcset)\s*=\s*"([^"]*)"/gi)) {
    if (!m[2].startsWith(ALLOWED)) throw new Error(`${m[1]} points outside orchurate.com: ${m[2]}`);
  }
  for (const m of block.matchAll(/\]\(([^)]*)\)/g)) {
    if (!m[1].startsWith(ALLOWED)) throw new Error(`markdown link points outside orchurate.com: ${m[1]}`);
  }
  return block;
}

export function replaceBlock(readme, block) {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END);
  if (start < 0 || end < 0) throw new Error('README is missing the orchard markers');
  if (readme.indexOf(START, start + 1) >= 0 || readme.indexOf(END, end + 1) >= 0) throw new Error('README has more than one pair of orchard markers');
  if (end < start) throw new Error('orchard markers are out of order');
  return `${readme.slice(0, start + START.length)}\n\n${block.trim()}\n\n${readme.slice(end)}`;
}

export async function fetchBlock(fetchFn = fetch, url = BLOCK_URL) {
  const res = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status !== 200) throw new Error(`fetching ${url} returned ${res.status}`);
  return res.text();
}

export async function updateReadme(path, fetchFn = fetch) {
  const block = validateBlock(await fetchBlock(fetchFn));
  const readme = await readFile(path, 'utf8');
  const next = replaceBlock(readme, block);
  if (next === readme) return false;
  await writeFile(path, next);
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log((await updateReadme('README.md')) ? 'README updated' : 'README unchanged');
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
```

- [ ] **Step 4: Run the tests.**
  - Run: `node --test`
  - Expected: all pass.

- [ ] **Step 5: Write `README.md` and `.github/workflows/orchard.yml`.**

`README.md`:

```html
<a href="https://orchurate.com"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://orchurate.com/profile/banner-night.svg">
  <img alt="An orchard of glyph trees grown from the code of momentmaker's projects" src="https://orchurate.com/profile/banner-day.svg" width="100%">
</picture></a>

<p align="center"><em>know within, do without</em></p>

<!-- orchard:start -->
<!-- orchard:end -->

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://orchurate.com/profile/rings-night.svg">
  <img alt="Growth rings: one ring per year of commits across every project" src="https://orchurate.com/profile/rings-day.svg" width="300">
</picture></p>

<details><summary>something odd in the orchard…</summary>

One character in the orchard is not like the others. <a href="https://orchurate.com/anomaly/">Find it.</a>

</details>

<p align="center"><a href="https://orchurate.com">walk the orchard</a> · <a href="https://github.com/momentmaker/orchurate/discussions/1">plant a seed</a> · <a href="https://fz.ax">fz.ax</a></p>
```

`.github/workflows/orchard.yml`:

```yaml
name: The orchard this week

on:
  schedule:
    - cron: '17 7 * * *'
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: orchard
  cancel-in-progress: false

jobs:
  update:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: node --test
      - run: node scripts/update-readme.mjs
      - name: Commit if the orchard changed
        run: |
          if git diff --quiet; then
            echo "The orchard is unchanged."
            exit 0
          fi
          git config user.name 'github-actions[bot]'
          git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
          git commit -am 'chore: the orchard this week'
          git push
```

- [ ] **Step 6: Run the tests again, then commit locally.** No remote, no push.

```bash
cd ~/GitHub/momentmaker/momentmaker && node --test
git add README.md scripts tests .github
git commit -m "feat: the orchard on the profile, refreshed daily from orchurate.com

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: See it before anyone else does

No code. This is evidence for the owner. Nothing is committed.

- [ ] **Step 1: Build a local preview of the README with the real block.**

```bash
cd ~/GitHub/momentmaker/orchurate && npm run build && npm run profile
SCRATCH=/private/tmp/claude-501/-Users-rubberduck-GitHub-momentmaker-orchurate/d4424658-95c3-4efb-a0df-3ddb4e4b0c71/scratchpad
node --input-type=module -e "
import { readFileSync, writeFileSync } from 'node:fs';
import { replaceBlock, validateBlock } from '$HOME/GitHub/momentmaker/momentmaker/scripts/update-readme.mjs';
const block = validateBlock(readFileSync('dist/profile/block.md', 'utf8'));
writeFileSync('$SCRATCH/profile-readme.md', replaceBlock(readFileSync('$HOME/GitHub/momentmaker/momentmaker/README.md', 'utf8'), block));
"
gh api markdown -f mode=gfm -f text="$(cat $SCRATCH/profile-readme.md)" > $SCRATCH/profile-body.html
sed 's#https://orchurate.com/#http://localhost:4321/#g' $SCRATCH/profile-body.html | { echo '<!doctype html><meta charset="utf-8"><body style="max-width:900px;margin:2rem auto;font-family:system-ui">'; cat; } > $SCRATCH/profile-preview.html
```

Expected: `validateBlock` accepts the real block, and the preview file exists.

- [ ] **Step 2: View it with real images.**
  - Start the preview server with `npx astro preview` in the background.
  - Open `$SCRATCH/profile-preview.html` in Chrome through the DevTools MCP.
  - Take four screenshots:
    - light
    - dark (emulate `prefers-color-scheme: dark`)
    - dark with `prefers-reduced-motion: reduce`
    - phone width 390 px
  
  Expected:
  - The banner shows the trees in walk order, with weather.
  - The dark version shows the moon and the night sky.
  - The tiles are in a two-column grid.
  - The rings are centered.
  - Under reduced motion the pictures are complete and still.
  - The console shows no image errors.

- [ ] **Step 3: Open one tile and the banner directly** and check the breeze, the weather and the sap in motion. Then stop the preview server.

---

## After the plan (owner's go-ahead required)

1. Push orchurate `main`. The deploy then serves `https://orchurate.com/profile/*`.
2. Create the public repo `momentmaker/momentmaker` and push the local profile repo.
3. Run its workflow once with `gh workflow run orchard.yml`, so the block lands before the first 07:17 run.

# Tree colors and delights Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the one outside tree, give every tree its own golden-spaced color on the site and the profile, and add glow, growing in, commit sparks, a release-day shooting star and tree birthdays to both.

**Architecture:**
- One pure module, `src/orchard/tree-traits.ts`, decides each tree's color and its date-driven traits: birthday, sparks, release day.
- The profile SVG builders (`src/profile/`) and the Three.js site (`src/orchard/`) both read it.
- On the site:
  - per-tree color flows through the existing per-tree materials, plus new `TREE_COLOR` shader variants for shared pools
  - halos and sparks are two shared `Points` layers
  - the shooting star is one small `Points` that is only visible in flight
  - the grow-in reuses Watch it grow's birth mechanism

**Tech Stack:** TypeScript, Astro, Three.js (`ShaderMaterial`, `Points`), Vitest (node environment), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-orchurate-tree-colors-and-delights-design.md`

## Global Constraints

### Code style

- Comments: no comments that restate code. Tests use `// #given`, `// #when`, `// #then` (`#then` is required; `tests/unit/test-style.test.ts` enforces it).
- TypeScript: explicit return types on exported functions, no floating promises, kebab-case file names, American English.

### Commits and publishing

- Every commit compiles (`npx tsc --noEmit`) and passes `npx vitest run`.
- Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never use `--no-verify`.
- Push and deploy only on the owner's go-ahead.

### Hard limits

- **Hue:** `HUE_FROM = 172`, `HUE_SPAN = 128`, `GOLDEN = 0.6180339887`, `hsl(hue, 100%, 74%)`.
- **Dates:** all "today" checks are in **UTC**, on both the site and the profile.
- **Phone draw calls:** the peak stays ≤ 40 (`PHONE_DRAW_CALL_BUDGET`).
- **JavaScript:** `JS_BUDGET` = 180 KB gzip.
- **Profile images:** the banner stays ≤ 350 KB and each tile ≤ 150 KB.
- **Reduced motion:** every touch stays visible, and nothing moves.
- **Capture mode:** no touches are drawn; tree colors do apply.

## Review Focus

1. **A birthday tree that is also a seedling, or has no first commit:** no birthday and no crash. The tests are in Task 2.
2. **A release dated in the future or with an unparseable date:** it doesn't count as released. The tests are in Task 2.
3. **A detail load replacing a tree while the grow-in is running:** the new tree follows the grow-in instead of popping in at full size. The test is in Task 9 (`adopts a tree replaced mid-intro`).
4. **sessionStorage throws (privacy mode or blocked storage):** the grow-in plays, and nothing breaks. The test is in Task 9.
5. **An orchard with zero recent commits and no releases:** no sparks, no shooting star, and the SVG stays well-formed. The tests are in Tasks 5 and 7.

---

## File structure

**Create:**

| File | Purpose |
|---|---|
| `src/orchard/tree-traits.ts` | Pure: planting order, hues, near color, sap color, UTC birthday and age, spark count, release window, CSS hex |
| `src/orchard/trail-colors.ts` | Pure: the color of each ground-trail point from its nearest tree |
| `src/orchard/delights.ts` | Pure: spark allocation, halo geometry numbers, halo alpha per sky phase |
| `src/orchard/delights-view.ts` | Three.js: the halo layer and the spark pool |
| `src/orchard/shooting-star.ts` | Pure flight schedule, plus a small Three.js view |
| `src/orchard/intro.ts` | Pure: whether to grow in, and safe storage reads |
| `src/orchard/intro-view.ts` | Plays the grow-in |
| `src/ui/birthdays.ts` | Fills the caption and panel birthday text |
| `src/profile/delights.ts` | SVG: halo, grow wrapper, sparks, shooting star, blossoms, and their CSS |

**Modify:**

| File | Change |
|---|---|
| `projects.yaml` | Remove the plugin |
| `src/orchard/materials.ts` | `TREE_COLOR` define for glyph and disc materials, `uRate` for the disc, `createSparkMaterial` |
| `src/orchard/tree-view.ts` | `options.color`, sap boost color |
| `src/orchard/scene.ts` | Pass hues to the trees, ground and tags; the `data-intro` busy flag |
| `src/orchard/season-view.ts` | Birthday gold |
| `src/orchard/life.ts` | Birthdays set, capture flag |
| `src/orchard/sap-view.ts` | Leaf color per particle, sap message color |
| `src/orchard/ground.ts` | Per-point trail colors |
| `src/orchard/tags.ts` | `--tree` |
| `src/orchard/grow-view.ts` | Export `prepareGrowth`; `growClock` gains a seconds argument (in `growth.ts`) |
| `src/orchard/growth.ts` | `growClock(elapsed, window, seconds)` |
| `src/orchard/extras.ts` | Attach delights, shooting star, intro, birthdays |
| `src/orchard/main.ts` | Pass `landing` |
| `src/orchard/capture-mode.ts` | `attachLife(handle, { now, capture: true })` |
| `src/ui/caption.ts` | `--tree` |
| `src/components/ProjectPanel.astro` | `color` prop, birthday slot |
| `src/layouts/OrchardLayout.astro` | Hues to panels |
| `src/styles/global.css` | `var(--tree, var(--cyan))`, `.panel-birthday` |
| `src/profile/sky.ts` | `treeTint` replaces `treeColor` |
| `src/profile/banner.ts` | Color and delights |
| `src/profile/tile.ts` | Color and delights |
| `src/profile/week.ts` | Birthday items |
| `scripts/budgets.ts` | `JS_BUDGET` 180 KB |

**Tests:**
- Create `tests/unit/orchard/tree-traits.test.ts`, `trail-colors.test.ts`, `delights.test.ts`, `shooting-star.test.ts`, `intro.test.ts`, `tests/unit/profile/delights.test.ts`, `tests/unit/ui/birthdays.test.ts`, and `tests/e2e/intro.spec.ts`, `tests/e2e/delights.spec.ts`.
- Modify `tests/unit/profile/{sky,banner,tile,week}.test.ts`, `tests/unit/orchard/{season-view,sap-view,grow-view,growth}.test.ts`, and `tests/e2e/{walk,caption,chrome}.spec.ts`.

---

### Task 1: Remove the plugin, refresh the data, measure the draw-call baseline

**Files:**
- Modify: `projects.yaml` (delete the `compound-engineering-plugin` entry, lines 60–66 and the blank line before it)
- Modify: `tests/e2e/walk.spec.ts:203`, `tests/e2e/caption.spec.ts` (station numbers), `tests/e2e/chrome.spec.ts:71`

**Interfaces:**
- Consumes: nothing.
- Produces: `public/data/*.json` without the plugin, and the measured phone draw-call peak written to the ledger as `Baseline phone peak: <n>`.

- [ ] **Step 1: Create the branch**

```bash
git checkout -b feat/tree-colors main
```

- [ ] **Step 2: Delete the plugin entry**

In `projects.yaml`, remove this block, with the blank line above it:

```yaml
  - id: compound-engineering-plugin
    name: compound-engineering-plugin
    repo: EveryInc/compound-engineering-plugin
    url: https://github.com/EveryInc/compound-engineering-plugin
    tagline: The Compound Engineering plugin for Claude Code, Codex, Cursor and more.
    kind: plugin
    zone: vault
```

- [ ] **Step 3: Re-harvest and build**

```bash
rm -f public/data/compound-engineering-plugin.json
GITHUB_TOKEN=$(gh auth token) npm run harvest > /tmp/harvest.log 2>&1; tail -5 /tmp/harvest.log
npm run build > /tmp/build.log 2>&1; tail -3 /tmp/build.log
node -e "const o=require('./public/data/overview.json');console.log(o.projects.length, o.projects.some(p=>p.entry.zone==='vault'), o.anomaly && o.anomaly.projectId)"
```

Expected: `7 false pancakemaker`.

If the `rm` is refused by the permission policy, leave the file. Nothing reads a detail file for a project that isn't in the overview.

- [ ] **Step 4: Update the e2e expectations that named the old first tree**

pancakemaker moves from station 2 to station 1, because the vault tree is gone.

- `tests/e2e/walk.spec.ts:203`: change `expect(await seen).toBe('compound-engineering-plugin');` to `expect(await seen).toBe('pancakemaker');`
- `tests/e2e/chrome.spec.ts:71`: change `toHaveAttribute('data-station', '2', …)` to `toHaveAttribute('data-station', '1', …)`
- `tests/e2e/caption.spec.ts`:
  - change every `walkTo(page, 2)` to `walkTo(page, 1)` (lines 20, 33, 67, 68, 114, 149, 161)
  - in the announcer test, line 69, change `walkTo(page, 3)` to `walkTo(page, 2)`
  - leave the trail test (lines 44–52) and line 179 as they are; they don't depend on which tree is there

- [ ] **Step 5: Run the affected e2e suites**

Run: `npx playwright test tests/e2e/caption.spec.ts tests/e2e/chrome.spec.ts tests/e2e/walk.spec.ts --project=webgl > /tmp/e2e1.log 2>&1; tail -15 /tmp/e2e1.log`

Expected: all pass.

Read the line `phone peak draw calls: …` in the log, and record the maximum in the ledger as `Baseline phone peak: <n>`.
- If `n + 3 > 40`, ledger the ruling now: Task 8 builds the shooting star as particles in the spark pool instead of its own `Points`. Task 8 says how.

- [ ] **Step 6: Run the unit tests**

Run: `npx vitest run > /tmp/unit1.log 2>&1; tail -4 /tmp/unit1.log`

Expected: all pass. Unit tests use fixtures, not `projects.yaml`.

- [ ] **Step 7: Commit**

```bash
git add projects.yaml tests/e2e/walk.spec.ts tests/e2e/caption.spec.ts tests/e2e/chrome.spec.ts
git commit -m "feat(orchard): the orchard grows only our own trees

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Tree traits, the shared pure module

**Files:**
- Create: `src/orchard/tree-traits.ts`
- Test: `tests/unit/orchard/tree-traits.test.ts`

**Interfaces:**
- Consumes: `mixColor`, `PALETTE` from `src/orchard/seasons.ts`; `OverviewProject`, `CommitRecord` from `src/lib/types.ts`.
- Produces:
  - Constants: `HUE_FROM`, `HUE_SPAN`, `GOLDEN`, `BIRTHDAY_GOLD = 0.55`, `SPARK_MAX = 10`, `RECENT_DAYS = 7`, `RELEASE_HOURS = 24`, `SAP_TREE_MIX = 0.4`.
  - Order and colors:
    - `plantingOrder(projects: OverviewProject[]): OverviewProject[]`
    - `hueAt(i: number): number`
    - `treeColorAt(i: number): number`
    - `treeNear(color: number): number`
    - `treeHues(projects: OverviewProject[]): Map<string, number>`
    - `sapColor(base: number): number`
    - `cssHex(color: number): string`
  - Dates:
    - `ageOn(p: OverviewProject, date: Date): number | null`
    - `isBirthday(p: OverviewProject, date: Date): boolean`
    - `recentCommitCount(commits: CommitRecord[], now: Date): number`
    - `sparkCount(commits: CommitRecord[], now: Date): number`
    - `releasedWithin(projects: OverviewProject[], now: Date): boolean`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import type { OverviewProject } from '../../../src/lib/types';
import { mixColor, PALETTE } from '../../../src/orchard/seasons';
import {
  ageOn, cssHex, hueAt, HUE_FROM, HUE_SPAN, isBirthday, plantingOrder, releasedWithin, sapColor, SAP_TREE_MIX, sparkCount, SPARK_MAX, treeColorAt, treeHues, treeNear,
} from '../../../src/orchard/tree-traits';
import { fixtureProject } from '../../helpers/profile-fixture';

const at = (iso: string): number => Date.parse(iso) / 1000;
const born = (id: string, iso: string | null): OverviewProject => fixtureProject(id, { firstCommit: iso === null ? null : { t: at(iso), m: 'init' } });
const released = (id: string, dates: string[]): OverviewProject => ({ ...fixtureProject(id), releases: dates.map((date) => ({ name: 'v1', date, url: 'https://example.com' })) });

describe('plantingOrder', () => {
  it('orders grove trees by first commit, ties by id, seedlings last by id, and leaves out the vault', () => {
    // #given
    const projects = [
      born('zeta', null),
      born('beta', '2026-03-01T00:00:00Z'),
      born('alpha', '2026-03-01T00:00:00Z'),
      born('old', '2025-01-01T00:00:00Z'),
      born('acorn', null),
      fixtureProject('outside', { zone: 'vault' }),
    ];

    // #then
    expect(plantingOrder(projects).map((p) => p.entry.id)).toEqual(['old', 'alpha', 'beta', 'acorn', 'zeta']);
  });
});

describe('hues', () => {
  it('spaces hues by the golden ratio inside the band', () => {
    // #then
    expect(hueAt(0)).toBe(HUE_FROM);
    for (let i = 0; i < 40; i++) {
      expect(hueAt(i)).toBeGreaterThanOrEqual(HUE_FROM);
      expect(hueAt(i)).toBeLessThan(HUE_FROM + HUE_SPAN);
    }
  });

  it('gives the first trees the colors the owner approved', () => {
    // #then
    expect([0, 1, 2, 3, 4, 5, 6].map(treeColorAt)).toEqual([0x7affed, 0x937aff, 0x7aceff, 0xd67aff, 0x7a8bff, 0x7af7ff, 0xac7aff]);
  });

  it('keeps every older tree’s color when a newer project is planted', () => {
    // #given
    const before = [born('a', '2026-01-01T00:00:00Z'), born('b', '2026-02-01T00:00:00Z')];
    const after = [...before, born('c', '2026-05-01T00:00:00Z')];

    // #when
    const was = treeHues(before);
    const now = treeHues(after);

    // #then
    expect(now.get('a')).toBe(was.get('a'));
    expect(now.get('b')).toBe(was.get('b'));
    expect(new Set(now.values()).size).toBe(3);
  });

  it('keeps the vault violet', () => {
    // #then
    expect(treeHues([fixtureProject('outside', { zone: 'vault' })]).get('outside')).toBe(PALETTE.vault);
  });

  it('derives the near color, the sap color and the CSS hex', () => {
    // #then
    expect(treeNear(0x7affed)).toBe(mixColor(0x7affed, 0xffffff, 0.8));
    expect(sapColor(0x7affed)).toBe(mixColor(PALETTE.amber, 0x7affed, SAP_TREE_MIX));
    expect(cssHex(0x0a0b0c)).toBe('#0a0b0c');
  });
});

describe('birthdays', () => {
  it('celebrates the first-commit anniversary in UTC once a tree is a year old', () => {
    // #given
    const p = born('kept', '2025-06-14T23:30:00Z');

    // #then
    expect(isBirthday(p, new Date('2026-06-14T00:10:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2026-06-15T00:10:00Z'))).toBe(false);
    expect(ageOn(p, new Date('2026-06-14T12:00:00Z'))).toBe(1);
    expect(ageOn(p, new Date('2026-06-13T12:00:00Z'))).toBe(0);
  });

  it('does not celebrate the planting day itself', () => {
    // #then
    expect(isBirthday(born('ehlo', '2026-12-12T10:00:00Z'), new Date('2026-12-12T20:00:00Z'))).toBe(false);
  });

  it('celebrates a Feb 29 tree on Feb 28 in other years', () => {
    // #given
    const p = born('leap', '2024-02-29T12:00:00Z');

    // #then
    expect(isBirthday(p, new Date('2025-02-28T12:00:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2025-03-01T12:00:00Z'))).toBe(false);
    expect(isBirthday(p, new Date('2028-02-29T12:00:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2028-02-28T12:00:00Z'))).toBe(false);
  });

  it('has no birthday or age without a first commit', () => {
    // #given
    const p = born('seed', null);

    // #then
    expect(isBirthday(p, new Date('2026-06-14T00:00:00Z'))).toBe(false);
    expect(ageOn(p, new Date('2026-06-14T00:00:00Z'))).toBeNull();
  });
});

describe('sparkCount', () => {
  const now = new Date('2026-07-15T06:00:00Z');
  const commits = (n: number, daysAgo = 1) => Array.from({ length: n }, () => ({ t: now.getTime() / 1000 - daysAgo * 86_400, m: 'x', a: 1, d: 0, f: [] }));

  it('counts only the last 7 days, grows with the square root and caps', () => {
    // #then
    expect(sparkCount([], now)).toBe(0);
    expect(sparkCount(commits(3, 8), now)).toBe(0);
    expect(sparkCount(commits(1), now)).toBe(2);
    expect(sparkCount(commits(6), now)).toBe(4);
    expect(sparkCount(commits(50), now)).toBe(SPARK_MAX);
  });
});

describe('releasedWithin', () => {
  const now = new Date('2026-12-15T06:17:00Z');

  it('is true for a release in the last 24 hours', () => {
    // #then
    expect(releasedWithin([released('kept', ['2026-12-14T13:32:31Z'])], now)).toBe(true);
  });

  it('is false for older, future or unreadable release dates', () => {
    // #then
    expect(releasedWithin([released('kept', ['2026-12-14T06:16:00Z'])], now)).toBe(false);
    expect(releasedWithin([released('kept', ['2026-12-15T11:57:32Z'])], now)).toBe(false);
    expect(releasedWithin([released('kept', ['not a date'])], now)).toBe(false);
    expect(releasedWithin([fixtureProject('none')], now)).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/tree-traits.test.ts`

Expected: FAIL, "Failed to resolve import ../../../src/orchard/tree-traits".

- [ ] **Step 3: Implement**

```ts
import type { CommitRecord, OverviewProject } from '../lib/types';
import { mixColor, PALETTE } from './seasons';

export const HUE_FROM = 172;
export const HUE_SPAN = 128;
export const GOLDEN = 0.6180339887;
export const TREE_LIGHTNESS = 0.74;
export const NEAR_MIX = 0.8;
export const SAP_TREE_MIX = 0.4;
export const BIRTHDAY_GOLD = 0.55;
export const RECENT_DAYS = 7;
export const SPARK_MAX = 10;
export const SPARK_FACTOR = 1.4;
export const RELEASE_HOURS = 24;
const DAY = 86_400;

function hslColor(hue: number, saturation: number, lightness: number): number {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}

const byId = (a: OverviewProject, b: OverviewProject): number => (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0);

export function plantingOrder(projects: OverviewProject[]): OverviewProject[] {
  const grove = projects.filter((p) => p.entry.zone === 'grove');
  const planted = grove.filter((p) => p.firstCommit !== null).sort((a, b) => a.firstCommit!.t - b.firstCommit!.t || byId(a, b));
  const waiting = grove.filter((p) => p.firstCommit === null).sort(byId);
  return [...planted, ...waiting];
}

export function hueAt(i: number): number {
  return HUE_FROM + HUE_SPAN * ((i * GOLDEN) % 1);
}

export function treeColorAt(i: number): number {
  return hslColor(hueAt(i), 1, TREE_LIGHTNESS);
}

export function treeNear(color: number): number {
  return mixColor(color, 0xffffff, NEAR_MIX);
}

export function sapColor(base: number): number {
  return mixColor(PALETTE.amber, base, SAP_TREE_MIX);
}

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function treeHues(projects: OverviewProject[]): Map<string, number> {
  const hues = new Map(plantingOrder(projects).map((p, i) => [p.entry.id, treeColorAt(i)]));
  for (const p of projects) if (p.entry.zone === 'vault') hues.set(p.entry.id, PALETTE.vault);
  return hues;
}

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function celebratedIn(year: number, month: number, day: number): { month: number; day: number } {
  return month === 1 && day === 29 && !isLeap(year) ? { month: 1, day: 28 } : { month, day };
}

export function ageOn(p: OverviewProject, date: Date): number | null {
  if (!p.firstCommit) return null;
  const b = new Date(p.firstCommit.t * 1000);
  const year = date.getUTCFullYear();
  const c = celebratedIn(year, b.getUTCMonth(), b.getUTCDate());
  const before = date.getUTCMonth() < c.month || (date.getUTCMonth() === c.month && date.getUTCDate() < c.day);
  return Math.max(0, year - b.getUTCFullYear() - (before ? 1 : 0));
}

export function isBirthday(p: OverviewProject, date: Date): boolean {
  if (!p.firstCommit) return false;
  const b = new Date(p.firstCommit.t * 1000);
  const c = celebratedIn(date.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return date.getUTCMonth() === c.month && date.getUTCDate() === c.day && (ageOn(p, date) ?? 0) >= 1;
}

export function recentCommitCount(commits: CommitRecord[], now: Date): number {
  const end = now.getTime() / 1000;
  return commits.filter((c) => c.t > end - RECENT_DAYS * DAY && c.t <= end).length;
}

export function sparkCount(commits: CommitRecord[], now: Date): number {
  const n = recentCommitCount(commits, now);
  return n === 0 ? 0 : Math.min(SPARK_MAX, Math.ceil(SPARK_FACTOR * Math.sqrt(n)));
}

export function releasedWithin(projects: OverviewProject[], now: Date): boolean {
  const end = now.getTime();
  return projects.some((p) =>
    p.releases.some((r) => {
      const t = Date.parse(r.date);
      return Number.isFinite(t) && t <= end && end - t <= RELEASE_HOURS * 3_600_000;
    }),
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/tree-traits.test.ts`

Expected: PASS (11 tests).

- [ ] **Step 5: Commit**

```bash
git add src/orchard/tree-traits.ts tests/unit/orchard/tree-traits.test.ts
git commit -m "feat(orchard): tree traits: a golden-spaced color per tree, birthdays, sparks and release days

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Site colors on trees, branches, sap, leaves and seasons

**Files:**
- Modify:
  - `src/orchard/materials.ts` (glyph `TREE_COLOR` define)
  - `src/orchard/tree-view.ts:19-23,96-98,122-124`
  - `src/orchard/scene.ts:133-147,241`
  - `src/orchard/season-view.ts:36,94-98`
  - `src/orchard/life.ts:10-14`
  - `src/orchard/sap-view.ts:32-70,107-117,144-146`
  - `src/orchard/capture-mode.ts:137`
- Test: `tests/unit/orchard/tree-view-color.test.ts` (create), `tests/unit/orchard/season-view.test.ts` (add), `tests/unit/orchard/sap-view.test.ts` (add)

**Interfaces:**
- Consumes: `treeHues`, `treeNear`, `sapColor`, `isBirthday`, `BIRTHDAY_GOLD` (Task 2).
- Produces:
  - `TreeViewOptions.color?: number`
  - `createGlyphMaterial({ …, vertexColors?: boolean })`, which reads `attribute vec3 aColor`
  - `createSeasonView(scene, ctx, opts?: { birthdays?: ReadonlySet<string> })`
  - `attachLife(handle, options?: { now?: () => Date; capture?: boolean })`

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/tree-view-color.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { seedlingOverview } from '../../../harvest/harvest';
import { PALETTE } from '../../../src/orchard/seasons';
import { createTreeView } from '../../../src/orchard/tree-view';
import { sapColor, treeNear } from '../../../src/orchard/tree-traits';
import { fakeViewContext } from './fake-view-context';

const project = (zone: 'grove' | 'vault' = 'grove') => seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone, links: [] });

describe('a tree’s own color', () => {
  it('paints glyphs, near glyphs, branches and sap flares from the given color', () => {
    // #when
    const view = createTreeView(project(), project().glyphs, [], fakeViewContext(), { color: 0x937aff });

    // #then
    expect(view.baseFar).toBe(0x937aff);
    expect(view.baseNear).toBe(treeNear(0x937aff));
    expect((view.branches.material.uniforms.uColor.value as THREE.Color).getHex()).toBe(new THREE.Color(0x937aff).getHex());
    expect((view.points.material.uniforms.uBoostColor.value as THREE.Color).getHex()).toBe(new THREE.Color(sapColor(0x937aff)).getHex());
  });

  it('falls back to the zone palette without a color', () => {
    // #when
    const view = createTreeView(project('vault'), project('vault').glyphs, [], fakeViewContext());

    // #then
    expect(view.baseFar).toBe(PALETTE.vault);
  });
});
```

Add to `tests/unit/orchard/season-view.test.ts`. Import `mixColor`, `PALETTE` and `SEASON_STYLE` from `seasons`, and `BIRTHDAY_GOLD` from `tree-traits`:

```ts
describe('a birthday tree', () => {
  beforeEach(stubCanvasDocument);
  afterEach(() => vi.unstubAllGlobals());

  it('turns gold on top of the season tint', () => {
    // #given
    const ctx = fakeViewContext();
    const project = seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone: 'grove', links: [] });
    const view = createTreeView(project, project.glyphs, [], ctx, { color: 0x7affed });
    const seasons = createSeasonView(new THREE.Scene(), ctx, { birthdays: new Set(['apple']) });
    const date = new Date(2026, 7, 1, 12);

    // #when
    seasons.apply(date, [view]);

    // #then
    const style = SEASON_STYLE.summer;
    const expected = mixColor(mixColor(0x7affed, style.tint, style.mix), PALETTE.gold, BIRTHDAY_GOLD);
    expect((view.points.material.uniforms.uFarColor.value as THREE.Color).getHex()).toBe(new THREE.Color(expected).getHex());
    expect((view.branches.material.uniforms.uColor.value as THREE.Color).getHex()).toBe(new THREE.Color(expected).getHex());
  });
});
```

Add to `tests/unit/orchard/sap-view.test.ts`. Read the file's existing setup first, then follow it: create a view with `{ color: 0x937aff }` and call `sap.spawnLeaf(view, 0)` once.

```ts
it('drops a leaf in the color of its tree', () => {
  // #given  (use this file's existing scene/view setup, with createTreeView(..., { color: 0x937aff }))
  // #when
  sap.spawnLeaf(view, 0);

  // #then
  const pool = scene.children.find((c) => c instanceof THREE.Points && (c as THREE.Points).geometry.getAttribute('aColor')) as THREE.Points;
  const color = pool.geometry.getAttribute('aColor');
  const want = new THREE.Color(0x937aff);
  expect([color.getX(0), color.getY(0), color.getZ(0)]).toEqual([want.r, want.g, want.b]);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/tree-view-color.test.ts tests/unit/orchard/season-view.test.ts tests/unit/orchard/sap-view.test.ts`

Expected: FAIL. `baseFar` is `0x7df9ff`, the birthdays option has no effect, and there is no `aColor` attribute.

- [ ] **Step 3: Implement**

`materials.ts`, glyph shaders. Add a `TREE_COLOR` variant.

In `GLYPH_VERTEX`, after the `#ifdef TINT` attribute block:

```glsl
  #ifdef TREE_COLOR
  attribute vec3 aColor;
  varying vec3 vColor;
  #endif
```

At the start of `main()`:

```glsl
    #ifdef TREE_COLOR
    vColor = aColor;
    #endif
```

In `GLYPH_FRAGMENT`, add the varying after the `TINT` block:

```glsl
  #ifdef TREE_COLOR
  varying vec3 vColor;
  #endif
```

Replace `vec3 c = mix(mix(uFarColor, uNearColor, vNear), uBoostColor, vBoost);` with:

```glsl
    vec3 far = uFarColor;
    #ifdef TREE_COLOR
    far = vColor;
    #endif
    vec3 c = mix(mix(far, uNearColor, vNear), uBoostColor, vBoost);
```

In `createGlyphMaterial`:
- add `vertexColors?: boolean` to the options type
- add `...(o.vertexColors ? { TREE_COLOR: '' } : {})` to `defines`

`tree-view.ts`:
- Add `color?: number;` to `TreeViewOptions`.
- Import `sapColor` and `treeNear` from `./tree-traits`.
- Replace lines 96–98 with:

```ts
  const vault = project.entry.zone === 'vault';
  const own = vault ? undefined : options.color;
  const baseFar = own ?? (vault ? PALETTE.vault : PALETTE.grove);
  const baseNear = own !== undefined ? treeNear(own) : vault ? PALETTE.vaultNear : PALETTE.groveNear;
```

After `const points = new THREE.Points(geometry, material);`, add:

```ts
  material.uniforms.uBoostColor.value.set(sapColor(baseFar));
```

`scene.ts`:
- Import `treeHues` from `./tree-traits`.
- After `const layout = layoutSpiral(projects);`, add `const hues = treeHues(projects);`.
- In both `createTreeView` calls (lines 143 and 241), add `color: hues.get(p.entry.id)` (line 241 uses `project.entry.id`) to the options object.
- Add `hues` to the returned handle and to `OrchardHandle` as `hues: ReadonlyMap<string, number>;`.

`season-view.ts`:
- Signature: `export function createSeasonView(scene: THREE.Scene, ctx: ViewContext, opts: { birthdays?: ReadonlySet<string> } = {}): SeasonView`
- Import `PALETTE` from `./seasons`, and `BIRTHDAY_GOLD` from `./tree-traits`.
- Replace `applyTo`'s first three color lines:

```ts
    const birthdays = opts.birthdays ?? new Set<string>();
    const tinted = mixColor(view.baseFar, style.tint, style.mix);
    const far = birthdays.has(view.id) ? mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD) : tinted;
    view.points.material.uniforms.uFarColor.value.set(far);
    view.points.material.uniforms.uNearColor.value.set(mixColor(view.baseNear, style.tint, style.mix * 0.5));
    view.branches.material.uniforms.uColor.value.set(far);
```

Hoist `const birthdays = opts.birthdays ?? new Set<string>();` to the top of `createSeasonView`.

`life.ts`:

```ts
export function attachLife(handle: OrchardHandle, options: { now?: () => Date; capture?: boolean } = {}): void {
  const now = options.now ?? ((): Date => new Date());
  const birthdays = new Set(options.capture ? [] : handle.overview.projects.filter((p) => isBirthday(p, now())).map((p) => p.entry.id));
```

Then:
- replace every `options.now()` with `now()`
- create the season view with `createSeasonView(handle.scene, handle.ctx, { birthdays })`
- import `isBirthday` from `./tree-traits`

`capture-mode.ts:137`: `attachLife(handle, { now: () => at, capture: true });`

`sap-view.ts`, leaf pool:
- add `const color = new Float32Array(LEAF_POOL * 3);`
- add `geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));`
- pass `vertexColors: true` to `createGlyphMaterial`
- change the `LeafPool.spawn` signature to `spawn(x: number, y: number, z: number, glyphIndex: number, tint: number): void`
- in `spawn`, set the color, and mark `aColor` for update in `update`:

```ts
      const c = new THREE.Color(tint);
      color.set([c.r, c.g, c.b], i * 3);
```

```ts
      geometry.attributes.aColor.needsUpdate = true;
```

- In `spawnLeaf`, pass `view.baseFar` as the fifth argument.
- In `startPulse`, change the message material's `far` and `near` to `sapColor(view.baseFar)`, and import `sapColor`.

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/unit/orchard > /tmp/u3.log 2>&1; tail -4 /tmp/u3.log; npx tsc --noEmit`

Expected: all pass, and `tsc` is clean.

- [ ] **Step 5: Commit**

```bash
git add src/orchard tests/unit/orchard
git commit -m "feat(orchard): every tree glows in its own color, down to its sap, leaves and birthday gold

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Trail, tags, caption and panel colors on the site

**Files:**
- Create: `src/orchard/trail-colors.ts`
- Modify:
  - `src/orchard/materials.ts` (disc `TREE_COLOR` and `uRate`)
  - `src/orchard/ground.ts`
  - `src/orchard/scene.ts:136,148`
  - `src/orchard/tags.ts:3-17`
  - `src/ui/caption.ts:35-45`
  - `src/components/ProjectPanel.astro`
  - `src/layouts/OrchardLayout.astro:182`
  - `src/styles/global.css:47,67,174`
- Test: `tests/unit/orchard/trail-colors.test.ts`, `tests/unit/orchard/tags.test.ts` (add)

**Interfaces:**
- Consumes: `hues` on the handle (Task 3), `cssHex` (Task 2).
- Produces:
  - `trailColors(layout: SpiralLayout, projects: OverviewProject[], hues: ReadonlyMap<string, number>): number[]`
  - `createDiscMaterial({ …, vertexColors?: boolean })` with `uRate` (default 1.7)
  - `createGround(layout, ctx, isPhone, uAlong, colors: number[])`
  - `createTags(host, projects, hues)`

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/trail-colors.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { PATH_COLOR } from '../../../src/orchard/ground';
import { mixColor } from '../../../src/orchard/seasons';
import { layoutSpiral } from '../../../src/orchard/spiral';
import { TRAIL_TREE_MIX, trailColors } from '../../../src/orchard/trail-colors';
import { treeHues } from '../../../src/orchard/tree-traits';
import { fixtureProject } from '../../helpers/profile-fixture';

describe('trailColors', () => {
  it('colors each trail point after its nearest tree, half and half with the path', () => {
    // #given
    const projects = ['a', 'b', 'c'].map((id, i) => fixtureProject(id, { firstCommit: { t: 1_700_000_000 + i, m: 'x' } }));
    const layout = layoutSpiral(projects);
    const hues = treeHues(projects);

    // #when
    const colors = trailColors(layout, projects, hues);

    // #then
    expect(colors).toHaveLength(layout.path.length);
    const p = layout.path[0];
    const nearest = layout.positions.reduce((best, t, i) => (Math.hypot(t.x - p.x, t.z - p.z) < Math.hypot(layout.positions[best].x - p.x, layout.positions[best].z - p.z) ? i : best), 0);
    expect(colors[0]).toBe(mixColor(PATH_COLOR, hues.get(projects[nearest].entry.id)!, TRAIL_TREE_MIX));
  });

  it('keeps the path color when there are no trees', () => {
    // #then
    expect(trailColors({ ...layoutSpiral([]), path: [{ x: 0, z: 0 }] }, [], new Map())).toEqual([PATH_COLOR]);
  });
});
```

Add to `tests/unit/orchard/tags.test.ts`. Read its existing DOM stub first; `createTags` needs `document.createElement`. Then follow its pattern:

```ts
it('gives each tag its tree color as --tree', () => {
  // #given  (this file's document stub; one project 'kept' with a url)
  // #when
  const [tag] = createTags(host, [project], new Map([['kept', 0x937aff]]));

  // #then
  expect(tag.style.getPropertyValue('--tree')).toBe('#937aff');
});
```

If the file's stub elements don't implement `style.setProperty`/`getPropertyValue`, extend the stub with a small `Map`-backed style object inside the test file.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/trail-colors.test.ts tests/unit/orchard/tags.test.ts`

Expected: FAIL. `trail-colors` can't be resolved, and `--tree` is empty.

- [ ] **Step 3: Implement**

`src/orchard/trail-colors.ts`:

```ts
import type { OverviewProject } from '../lib/types';
import { PATH_COLOR } from './ground';
import { mixColor } from './seasons';
import type { SpiralLayout } from './spiral';

export const TRAIL_TREE_MIX = 0.5;

export function trailColors(layout: SpiralLayout, projects: OverviewProject[], hues: ReadonlyMap<string, number>): number[] {
  return layout.path.map((p) => {
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    layout.positions.forEach((t, i) => {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    });
    const hue = best < 0 ? undefined : hues.get(projects[best]?.entry.id ?? '');
    return hue === undefined ? PATH_COLOR : mixColor(PATH_COLOR, hue, TRAIL_TREE_MIX);
  });
}
```

`materials.ts`, disc shaders.

`DISC_VERTEX`: add the attribute and varying, and set the varying at the start of `main()`:

```glsl
  #ifdef TREE_COLOR
  attribute vec3 aColor;
  varying vec3 vColor;
  #endif
```

```glsl
    #ifdef TREE_COLOR
    vColor = aColor;
    #endif
```

`DISC_FRAGMENT`:
- add `uniform float uRate;` and the `#ifdef TREE_COLOR varying vec3 vColor; #endif` block
- replace `sin(uTime * 1.7 + vPhase)` with `sin(uTime * uRate + vPhase)`
- replace `vec3 color = uColor * uSky;` with:

```glsl
    vec3 color = uColor;
    #ifdef TREE_COLOR
    color = vColor;
    #endif
    color *= uSky;
```

`createDiscMaterial`:
- add `vertexColors?: boolean` to the options type
- add `...(o.vertexColors ? { TREE_COLOR: '' } : {})` to `defines`
- add `uRate: { value: 1.7 },` to `uniforms`

`ground.ts`:
- Signature: `createGround(layout: SpiralLayout, ctx: ViewContext, isPhone: boolean, uAlong: SharedUniform, colors: number[]): THREE.Group`
- After the `aAlong` attribute, add:

```ts
  const rgb: number[] = [];
  const c = new THREE.Color();
  for (const color of colors) {
    c.set(color);
    rgb.push(c.r, c.g, c.b);
  }
  trailGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(rgb, 3));
```

- Add `vertexColors: true` to the trail's `createDiscMaterial` call.

`scene.ts`:
- `scene.add(createGround(layout, ctx, isPhone, uAlong, trailColors(layout, projects, hues)));` (move `const hues` above this line)
- `const tags = createTags(tagHost, projects, hues);`

`tags.ts`:
- `export function createTags(host: HTMLElement, projects: OverviewProject[], hues: ReadonlyMap<string, number>): HTMLElement[]`
- after `el.dataset.project = p.entry.id;`, add:

```ts
    const hue = hues.get(p.entry.id);
    if (hue !== undefined) el.style.setProperty('--tree', cssHex(hue));
```

- import `cssHex` from `./tree-traits`

`caption.ts`:
- Import `cssHex`.
- In `show`, after `name.textContent = c.name;`:

```ts
    const hue = handle.hues.get(c.id);
    if (hue === undefined) card.style.removeProperty('--tree');
    else card.style.setProperty('--tree', cssHex(hue));
```

`ProjectPanel.astro`:
- Add `color: string;` to `Props` and destructure it: `const { project: p, color } = Astro.props;`
- On the `<dialog>`, add `style={`--tree: ${color}`}`.
- After the tagline paragraph, add `<p class="panel-birthday" hidden></p>`.

`OrchardLayout.astro`:
- Import `treeHues` and `cssHex` from `../orchard/tree-traits`, and `PALETTE` from `../orchard/seasons`.
- In the frontmatter: `const hues = treeHues(projects);`
- Line 182: `{projects.map((p) => <ProjectPanel project={p} color={cssHex(hues.get(p.entry.id) ?? PALETTE.grove)} />)}`

`global.css`:
- line 47: `border-left: 1px solid var(--tree, var(--cyan));`
- line 67: `.panel h2 { margin: 0.2rem 0; color: var(--tree, var(--cyan)); }`
- line 174: `.caption-name { color: var(--tree, var(--cyan)); font-weight: 700; }`
- add after line 68: `.panel-birthday { margin: 0.2rem 0 0; color: var(--amber); font-size: 0.75rem; }`

- [ ] **Step 4: Run the unit tests, the type check and the build**

Run: `npx vitest run > /tmp/u4.log 2>&1; tail -4 /tmp/u4.log; npx tsc --noEmit && npm run build > /tmp/b4.log 2>&1; tail -2 /tmp/b4.log`

Expected: all pass; the build finishes.

- [ ] **Step 5: Commit**

```bash
git add src tests/unit
git commit -m "feat(orchard): the path, tags, caption and panel take on each tree's color

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Profile colors and delights in the SVGs

**Files:**
- Create: `src/profile/delights.ts`
- Modify: `src/profile/sky.ts:25-28`, `src/profile/banner.ts`, `src/profile/tile.ts`
- Test: `tests/unit/profile/delights.test.ts` (create), `tests/unit/profile/sky.test.ts:21-24`, `tests/unit/profile/banner.test.ts` (add), `tests/unit/profile/tile.test.ts` (add)

**Interfaces:**
- Consumes: `treeHues`, `isBirthday`, `ageOn`, `sparkCount`, `releasedWithin`, `BIRTHDAY_GOLD` (Task 2); `commitsOf` (`src/profile/input.ts`); `TreeArt`, `Placement`, `toScreen` (`src/profile/tree-art.ts`).
- Produces:
  - `treeTint(base: number, season: Season, birthday?: boolean): number` (replaces `treeColor`)
  - Constants: `HALO_NIGHT = 0.32`, `HALO_DAY = 0.14`, `GROW_FIRST = 0.25`, `GROW_STEP = 0.35`, `BLOSSOMS = 14`, `DELIGHTS_CSS: string`
  - SVG builders:
    - `haloSvg(key: string, art: TreeArt, at: Placement, mode: Mode): string`
    - `growWrap(body: string, at: Placement, index: number): string`
    - `sparksSvg(art: TreeArt, at: Placement, count: number, color: number, rng: () => number): string`
    - `shootingStarSvg(width: number): string`
    - `blossomsSvg(art: TreeArt, at: Placement, rng: () => number): string`

- [ ] **Step 1: Write the failing tests**

`tests/unit/profile/delights.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { blossomsSvg, BLOSSOMS, growWrap, HALO_DAY, HALO_NIGHT, haloSvg, shootingStarSvg, sparksSvg } from '../../../src/profile/delights';
import { treeArt, type Placement } from '../../../src/profile/tree-art';
import { xmlProblems } from '../../helpers/xml';
import { fixtureProject } from '../../helpers/profile-fixture';

const art = treeArt(fixtureProject('kept'), 300, null, 'k');
const at: Placement = { x: 200, baseY: 220, scale: 10, color: '#937aff', fontSize: 5, delay: 0 };

describe('profile delights', () => {
  it('draws a halo in the tree color, brighter at night', () => {
    // #when
    const night = haloSvg('3', art, at, 'night');
    const day = haloSvg('3', art, at, 'day');

    // #then
    expect(night).toContain('id="halo-3"');
    expect(night).toContain(`stop-color="#937aff" stop-opacity="${HALO_NIGHT}"`);
    expect(day).toContain(`stop-opacity="${HALO_DAY}"`);
    expect(xmlProblems(`<svg xmlns="http://www.w3.org/2000/svg">${night}</svg>`)).toEqual([]);
  });

  it('wraps a tree so it grows from its base after a delay by walk index', () => {
    // #then
    expect(growWrap('<g/>', at, 0)).toBe('<g class="grow" style="transform-origin:200px 220px;animation-delay:0.25s"><g/></g>');
    expect(growWrap('<g/>', at, 2)).toContain('animation-delay:0.95s');
  });

  it('draws the asked number of sparks, and none for zero', () => {
    // #then
    expect(sparksSvg(art, at, 4, 0x937aff, seeded('s')).match(/class="spark"/g)).toHaveLength(4);
    expect(sparksSvg(art, at, 0, 0x937aff, seeded('s'))).toBe('');
  });

  it('hides the shooting star at rest so reduced motion never shows it', () => {
    // #then
    expect(shootingStarSvg(1280)).toMatch(/^<defs>.*<\/defs><g class="star" opacity="0">/);
  });

  it('blooms gold blossoms on a birthday tree', () => {
    // #then
    expect(blossomsSvg(art, at, seeded('b')).match(/✿/g)).toHaveLength(BLOSSOMS);
  });
});
```

In `tests/unit/profile/sky.test.ts`:
- replace the `treeColor` test, and change the import from `treeColor` to `treeTint`
- add `BIRTHDAY_GOLD` from `tree-traits` to the imports

```ts
  it('tints a tree’s own color by season, and gilds it on a birthday', () => {
    // #then
    const tinted = mixColor(0x937aff, SEASON_STYLE.autumn.tint, SEASON_STYLE.autumn.mix);
    expect(treeTint(0x937aff, 'autumn')).toBe(tinted);
    expect(treeTint(0x937aff, 'autumn', true)).toBe(mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD));
  });
```

Add to `tests/unit/profile/banner.test.ts`:

```ts
describe('banner delights', () => {
  const DATE = '2026-07-15T06:17:00Z';
  const now = Date.parse(DATE) / 1000;
  const busy = (id: string, extra = {}) =>
    fixtureProject(id, { firstCommit: { t: Date.parse('2025-07-15T09:00:00Z') / 1000, m: 'init' }, commits: [{ t: now - 3600, m: 'x', a: 1, d: 0, f: [] }], ...extra });

  it('gives every tree a halo and a grow wrapper, in walk order', () => {
    // #given
    const input = fixtureInput(orchard(), { date: DATE });

    // #when
    const svg = bannerSvg(input, 'night');

    // #then
    expect(svg.match(/class="halo"/g)).toHaveLength(bannerLayout(input).length);
    expect(svg).toContain('animation-delay:0.25s');
  });

  it('shows sparks only for recent commits and the star only on a release day', () => {
    // #given
    const quiet = fixtureInput(orchard(), { date: DATE });
    const lively = fixtureInput(fixtureOverview([{ ...busy('kept'), releases: [{ name: 'v1', date: '2026-07-15T01:00:00Z', url: 'https://x' }] }]), { date: DATE });

    // #then
    expect(bannerSvg(quiet, 'day')).not.toContain('class="spark"');
    expect(bannerSvg(quiet, 'day')).not.toContain('class="star"');
    expect(bannerSvg(lively, 'day').match(/class="spark"/g)).toHaveLength(2);
    expect(bannerSvg(lively, 'day')).toContain('class="star"');
  });

  it('blooms a birthday tree', () => {
    // #given
    const input = fixtureInput(fixtureOverview([busy('kept')]), { date: DATE });

    // #then
    expect(bannerSvg(input, 'night').match(/✿/g)).toHaveLength(14);
  });
});
```

Add to `tests/unit/profile/tile.test.ts`:

```ts
  it('names the tree in its color, and says when it turns a year older', () => {
    // #given
    const p = fixtureProject('kept', { firstCommit: { t: Date.parse('2025-07-15T09:00:00Z') / 1000, m: 'init' } });

    // #when
    const svg = tileSvg(fixtureInput(fixtureOverview([p]), { date: '2026-07-15T06:17:00Z' }), p, 'night');

    // #then
    expect(svg).toContain('class="halo"');
    expect(svg).toContain('turns 1 today');
    expect(svg).toMatch(/<text x="200" y="244" fill="#[0-9a-f]{6}" font-size="15">kept<\/text>/);
  });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/profile`

Expected: FAIL. `delights` can't be resolved, `treeTint` isn't exported, and there's no halo or star.

- [ ] **Step 3: Implement**

`src/profile/sky.ts`:
- replace `treeColor` with the function below
- import `BIRTHDAY_GOLD` from `../orchard/tree-traits`
- remove the `Zone` import if it's now unused

```ts
export function treeTint(base: number, season: Season, birthday = false): number {
  const s = SEASON_STYLE[season];
  const tinted = mixColor(base, s.tint, s.mix);
  return birthday ? mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD) : tinted;
}
```

`src/profile/delights.ts`:

```ts
import { mixColor, PALETTE } from '../orchard/seasons';
import { hex, round, type Mode } from './svg';
import { toScreen, type Placement, type TreeArt } from './tree-art';

export const HALO_NIGHT = 0.32;
export const HALO_DAY = 0.14;
export const GROW_SECONDS = 1.4;
export const GROW_FIRST = 0.25;
export const GROW_STEP = 0.35;
export const SPARK_RADIUS = 1.8;
export const SPARK_RISE = 70;
export const SPARK_WHITE = 0.45;
export const BLOSSOMS = 14;
const STAR_COLOR = '#fff8dc';

export const DELIGHTS_CSS = [
  `.grow{animation:grow ${GROW_SECONDS}s cubic-bezier(.2,.8,.3,1) both}`,
  '@keyframes grow{from{transform:scale(.02,0);opacity:0}to{transform:none;opacity:1}}',
  '.halo{animation:halo 7s ease-in-out infinite alternate}@keyframes halo{from{opacity:.75}to{opacity:1}}',
  `.spark{animation:spark var(--d) ease-out var(--w) infinite both}@keyframes spark{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-${SPARK_RISE}px);opacity:0}}`,
  '.star{animation:star 16s linear 5s infinite both}',
  '@keyframes star{0%{transform:translate(0,0);opacity:0}2%{opacity:1}9%{transform:translate(-520px,150px);opacity:0}100%{transform:translate(-520px,150px);opacity:0}}',
].join('');

export function haloSvg(key: string, art: TreeArt, at: Placement, mode: Mode): string {
  const cy = at.baseY - art.height * at.scale * 0.62;
  const rx = 1.25 * Math.max(art.radius, 1.5) * at.scale;
  const ry = 0.5 * art.height * at.scale;
  const peak = mode === 'night' ? HALO_NIGHT : HALO_DAY;
  return (
    `<defs><radialGradient id="halo-${key}"><stop offset="0" stop-color="${at.color}" stop-opacity="${peak}"/>` +
    `<stop offset="1" stop-color="${at.color}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse class="halo" cx="${round(at.x)}" cy="${round(cy)}" rx="${round(rx)}" ry="${round(ry)}" fill="url(#halo-${key})"/>`
  );
}

export function growWrap(body: string, at: Placement, index: number): string {
  const delay = (GROW_FIRST + GROW_STEP * index).toFixed(2);
  return `<g class="grow" style="transform-origin:${round(at.x)}px ${round(at.baseY)}px;animation-delay:${delay}s">${body}</g>`;
}

function canopyPoint(art: TreeArt, at: Placement, rng: () => number): { x: number; y: number } {
  const g = art.glyphs[Math.floor(rng() * art.glyphs.length)];
  return toScreen(at, { x: g.x, y: g.y });
}

export function sparksSvg(art: TreeArt, at: Placement, count: number, color: number, rng: () => number): string {
  if (count <= 0 || art.glyphs.length === 0) return '';
  const fill = hex(mixColor(color, 0xffffff, SPARK_WHITE));
  return Array.from({ length: count }, () => {
    const s = canopyPoint(art, at, rng);
    const d = (4 + rng() * 4).toFixed(1);
    const w = (2 + rng() * 6).toFixed(1);
    return `<circle class="spark" style="--d:${d}s;--w:${w}s" cx="${round(s.x)}" cy="${round(s.y)}" r="${SPARK_RADIUS}" fill="${fill}"/>`;
  }).join('');
}

export function shootingStarSvg(width: number): string {
  const x = width - 270;
  return (
    `<defs><linearGradient id="star-trail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${STAR_COLOR}"/>` +
    `<stop offset="1" stop-color="${STAR_COLOR}" stop-opacity="0"/></linearGradient></defs>` +
    `<g class="star" opacity="0"><line x1="${x}" y1="40" x2="${x + 50}" y2="26" stroke="url(#star-trail)" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="${x}" cy="40" r="1.8" fill="${STAR_COLOR}"/></g>`
  );
}

export function blossomsSvg(art: TreeArt, at: Placement, rng: () => number): string {
  if (art.glyphs.length === 0) return '';
  return Array.from({ length: BLOSSOMS }, () => {
    const s = canopyPoint(art, at, rng);
    return `<text x="${round(s.x)}" y="${round(s.y)}" fill="${hex(PALETTE.gold)}" font-size="9" text-anchor="middle">✿</text>`;
  }).join('');
}
```

`src/profile/banner.ts`:
- Imports:
  - add `treeHues`, `isBirthday`, `sparkCount` and `releasedWithin` from `../orchard/tree-traits`
  - add `commitsOf` from `./input`
  - add `treeTint` from `./sky` (replacing `treeColor`)
  - add the delights builders from `./delights`
- Replace the `trees` computation in `bannerSvg`:

```ts
  const hues = treeHues(overview.projects);
  const key = dateKey(date);
  const trees = layout
    .map((t, n) => {
      const p = byId.get(t.id)!;
      const birthday = isBirthday(p, date);
      const tint = treeTint(hues.get(t.id) ?? PALETTE.grove, season, birthday);
      const at = {
        x: t.x,
        baseY: GROUND_Y,
        scale: t.scale,
        color: hex(tint),
        fontSize: Math.max(5, GLYPH_WORLD * t.scale),
        delay: (t.x / BANNER_W) * GUST_TRAVEL_SECONDS,
        maxBranches,
      };
      const tree = treeSvg(t.art, at, overview.anomaly?.projectId === t.id ? overview.anomaly.char : null);
      const bloom = birthday ? blossomsSvg(t.art, at, seeded(key, t.id, 'bloom')) : '';
      const sparks = sparksSvg(t.art, at, sparkCount(commitsOf(input, p), date), birthday ? PALETTE.gold : tint, seeded(key, t.id, 'spark'));
      return growWrap(haloSvg(String(n), t.art, at, mode) + tree + bloom + sparks, at, n);
    })
    .join('');
```

- In `body`, insert `releasedWithin(overview.projects, date) ? shootingStarSvg(BANNER_W) : '',` right after the moon line.
- In `svgDocument`, use `css: BREEZE_CSS + WEATHER_CSS + DELIGHTS_CSS`.

`src/profile/tile.ts`:
- Imports: `treeHues`, `isBirthday`, `ageOn` and `sparkCount` from `../orchard/tree-traits`; `treeTint` from `./sky`; `haloSvg`, `sparksSvg`, `blossomsSvg` and `DELIGHTS_CSS` from `./delights`.
- Inside `tileSvg`, before `at`:

```ts
  const birthday = isBirthday(project, input.date);
  const tint = treeTint(treeHues(input.overview.projects).get(id) ?? PALETTE.grove, season, birthday);
```

- Set `at.color` to `hex(tint)`.
- Replace the tree push with:

```ts
    haloSvg('t', art, at, mode),
    `<g opacity="${SKY[phaseFor(mode)].brightness}">${treeSvg(art, at)}</g>`,
    birthday ? blossomsSvg(art, at, seeded(key, id, 'bloom')) : '',
    sparksSvg(art, at, sparkCount(commits, input.date), birthday ? PALETTE.gold : tint, seeded(key, id, 'spark')),
```

  Move `const commits = commitsOf(input, project);` above `parts`.

- Name line: `<text x="${CENTER}" y="244" fill="${hex(tint)}" font-size="15">…`
- Caption line: if `birthday`, show `<text x="${CENTER}" y="286" fill="${hex(PALETTE.gold)}" font-size="10">turns ${ageOn(project, input.date)} today</text>` before the seedling and fruit alternatives.
- `css: BREEZE_CSS + SAP_CSS + DELIGHTS_CSS`.

- [ ] **Step 4: Run the profile tests, the type check, and a real-data render**

Run: `npx vitest run tests/unit/profile > /tmp/u5.log 2>&1; tail -4 /tmp/u5.log; npx tsc --noEmit && npm run build > /dev/null 2>&1 && npm run profile && npm run check:size`

Expected:
- the tests pass
- `Profile: 18 files … largest banner-… at <350 KB`
- `check:size` prints OK

- [ ] **Step 5: Commit**

```bash
git add src/profile tests/unit/profile
git commit -m "feat(profile): colored trees that grow in, glow, spark, bloom on birthdays, and a star on release days

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Birthdays in the weekly line

**Files:**
- Modify: `src/profile/week.ts:13-36`
- Test: `tests/unit/profile/week.test.ts` (add)

**Interfaces:**
- Consumes: `isBirthday`, `ageOn` (Task 2).
- Produces: `weekItems` returns birthday items first.

- [ ] **Step 1: Write the failing tests**

Add inside `describe('weekItems', …)`:

```ts
  it('opens with a birthday, which counts toward the cap while the seeds item stays', () => {
    // #given
    const o = fixtureOverview(
      [
        fixtureProject('kept', { firstCommit: { t: Date.parse('2025-07-15T10:00:00Z') / 1000, m: 'init' }, commits: [c(1, 10, 0)] }),
        fixtureProject('a', { commits: [c(1, 500, 0)] }),
        fixtureProject('b', { commits: [c(1, 400, 0)] }),
      ],
      { guestbook: [fixtureSeed('2026-07-14T00:00:00Z')] },
    );

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['kept turns 1 today', 'a grew 500 lines', '1 new seed planted']);
  });
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/unit/profile/week.test.ts`

Expected: FAIL. The items begin with `'a grew 500 lines'`.

- [ ] **Step 3: Implement**

In `weekItems`:
- add `const birthdays: string[] = [];` next to `sprouted`
- at the top of the project loop, add:

```ts
    if (isBirthday(p, input.date)) birthdays.push(`${name} turns ${ageOn(p, input.date)} today`);
```

- change `projectItems`:

```ts
  const projectItems = [...birthdays, ...sprouted, ...changes.map((c) => c.text)].slice(0, WEEK_MAX_ITEMS - seedItem.length);
```

- import `ageOn` and `isBirthday` from `../orchard/tree-traits`

- [ ] **Step 4: Run the profile tests**

Run: `npx vitest run tests/unit/profile`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/profile/week.ts tests/unit/profile/week.test.ts
git commit -m "feat(profile): the weekly line opens with a tree's birthday

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Halos and sparks on the site, and the JS budget

**Files:**
- Create: `src/orchard/delights.ts`, `src/orchard/delights-view.ts`
- Modify:
  - `src/orchard/materials.ts` (`createSparkMaterial`)
  - `src/orchard/extras.ts:162-175`
  - `scripts/budgets.ts:1`
- Test: `tests/unit/orchard/delights.test.ts`

**Interfaces:**
- Consumes: `handle.hues`, `isBirthday`, `sparkCount`, `BIRTHDAY_GOLD` (Tasks 2–3); `toDays` (`growth.ts`); `atmosphereFor` (`atmosphere.ts`).
- Produces:
  - Pure helpers:
    - `allocateSparks(counts: number[], cap: number): number[]`
    - `haloAlpha(phase: SkyPhase): number`
    - constants `SPARKS_PHONE = 30`, `SPARKS_LAPTOP = 80`, `BIRTHDAY_MOTES = 12`, `HALO_RATE = 2π/7`
  - View: `createDelights(handle: OrchardHandle, now: () => Date): { setPhase(phase: SkyPhase): void; animate(nowSec: number): void }`
  - `createSparkMaterial(o: { uScale: SharedUniform; uSky: SharedUniform; uGrow: SharedUniform }): THREE.ShaderMaterial` with a `uTime` uniform

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { allocateSparks, haloAlpha } from '../../../src/orchard/delights';

describe('allocateSparks', () => {
  it('gives each tree its count in walk order until the cap runs out', () => {
    // #then
    expect(allocateSparks([10, 10, 10, 10], 30)).toEqual([10, 10, 10, 0]);
    expect(allocateSparks([4, 0, 7], 80)).toEqual([4, 0, 7]);
    expect(allocateSparks([5, 5], 7)).toEqual([5, 2]);
    expect(allocateSparks([], 30)).toEqual([]);
  });
});

describe('haloAlpha', () => {
  it('is strongest at night and faintest by day', () => {
    // #then
    expect(haloAlpha('night')).toBe(0.32);
    expect(haloAlpha('day')).toBe(0.14);
    expect(haloAlpha('dusk')).toBeGreaterThan(haloAlpha('day'));
    expect(haloAlpha('dusk')).toBeLessThan(haloAlpha('night'));
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/unit/orchard/delights.test.ts`

Expected: FAIL, unresolved import.

- [ ] **Step 3: Implement**

`src/orchard/delights.ts`:

```ts
import type { SkyPhase } from './seasons';

export const SPARKS_PHONE = 30;
export const SPARKS_LAPTOP = 80;
export const BIRTHDAY_MOTES = 12;
export const HALO_RATE = (2 * Math.PI) / 7;
export const HALO_BREATH = 0.25;
export const HALO_HEIGHT = 0.62;
export const HALO_SPAN = 2.5;
const HALO_ALPHA: Record<SkyPhase, number> = { night: 0.32, dusk: 0.23, dawn: 0.23, day: 0.14 };

export function allocateSparks(counts: number[], cap: number): number[] {
  let left = cap;
  return counts.map((n) => {
    const take = Math.max(0, Math.min(n, left));
    left -= take;
    return take;
  });
}

export function haloAlpha(phase: SkyPhase): number {
  return HALO_ALPHA[phase];
}
```

`materials.ts`, the spark material:

```ts
const SPARK_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aBirth;
  uniform float uTime;
  uniform float uGrow;
  uniform float uScale;
  uniform float uSize;
  varying vec3 vColor;
  varying float vFade;
  const float LIFE = 6.0;
  const float RISE = 3.0;
  void main() {
    float age = mod(uTime + aPhase, LIFE) / LIFE;
    vec4 mv = viewMatrix * modelMatrix * vec4(position + vec3(0.0, age * RISE, 0.0), 1.0);
    vColor = aColor;
    vFade = smoothstep(0.0, 0.15, age) * (1.0 - age) * step(aBirth, uGrow);
    gl_PointSize = uSize * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;

const SPARK_FRAGMENT = /* glsl */ `
  uniform float uSky;
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vFade * uAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor * uSky, a);
    #include <colorspace_fragment>
  }
`;

export function createSparkMaterial(o: { uScale: SharedUniform; uSky: SharedUniform; uGrow: SharedUniform }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: o.uScale, uSky: o.uSky, uGrow: o.uGrow, uTime: { value: 0 }, uSize: { value: 0.12 }, uAlpha: { value: 1 } },
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    ...additive,
  });
}
```

`src/orchard/delights-view.ts`:

```ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { BIRTHDAY_MOTES, allocateSparks, haloAlpha, HALO_BREATH, HALO_HEIGHT, HALO_RATE, HALO_SPAN, SPARKS_LAPTOP, SPARKS_PHONE } from './delights';
import { toDays } from './growth';
import { createDiscMaterial, createSparkMaterial } from './materials';
import type { OrchardHandle } from './scene';
import { mixColor, PALETTE, type SkyPhase } from './seasons';
import { walkOrder } from './spiral';
import { BIRTHDAY_GOLD, isBirthday, sparkCount } from './tree-traits';

export interface DelightsView {
  setPhase(phase: SkyPhase): void;
  animate(nowSec: number): void;
}

const HALO_SIZE = 2.15;
const SPARK_WHITE = 0.45;

export function createDelights(handle: OrchardHandle, now: () => Date): DelightsView {
  const { overview, views, ctx, scene } = handle;
  const today = now();
  const color = new THREE.Color();
  const birthdays = new Set(overview.projects.filter((p) => isBirthday(p, today)).map((p) => p.entry.id));
  const baseOf = (i: number): number => {
    const base = handle.hues.get(overview.projects[i].entry.id) ?? PALETTE.grove;
    return birthdays.has(overview.projects[i].entry.id) ? mixColor(base, PALETTE.gold, BIRTHDAY_GOLD) : base;
  };
  const birthOf = (i: number): number => toDays(overview.projects[i].firstCommit?.t ?? 0);

  const halo = { pos: [] as number[], size: [] as number[], rgb: [] as number[], phase: [] as number[], birth: [] as number[] };
  views.forEach((v, i) => {
    halo.pos.push(v.group.position.x, v.built.height * HALO_HEIGHT, v.group.position.z);
    halo.size.push(HALO_SPAN * Math.max(v.built.radius, 1.5));
    color.set(baseOf(i));
    halo.rgb.push(color.r, color.g, color.b);
    halo.phase.push(i * 1.3);
    halo.birth.push(birthOf(i));
  });
  const haloGeometry = new THREE.BufferGeometry();
  haloGeometry.setAttribute('position', new THREE.Float32BufferAttribute(halo.pos, 3));
  haloGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(halo.size, 1));
  haloGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(halo.rgb, 3));
  haloGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(halo.phase, 1));
  haloGeometry.setAttribute('aBirth', new THREE.Float32BufferAttribute(halo.birth, 1));
  const haloMaterial = createDiscMaterial({ color: 0xffffff, size: HALO_SIZE, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow, vertexColors: true });
  haloMaterial.uniforms.uTwinkle.value = HALO_BREATH;
  haloMaterial.uniforms.uRate.value = HALO_RATE;
  const halos = new THREE.Points(haloGeometry, haloMaterial);
  halos.frustumCulled = false;
  halos.renderOrder = -1;
  scene.add(halos);

  const order = walkOrder(overview.projects);
  const wanted = order.map((i) => sparkCount(overview.projects[i].commits, today) + (birthdays.has(overview.projects[i].entry.id) ? BIRTHDAY_MOTES : 0));
  const given = allocateSparks(wanted, handle.isPhone ? SPARKS_PHONE : SPARKS_LAPTOP);
  const spark = { pos: [] as number[], rgb: [] as number[], phase: [] as number[], birth: [] as number[] };
  order.forEach((i, k) => {
    const v = views[i];
    const glyphs = v.built.glyphPositions.length / 3;
    if (glyphs === 0) return;
    const rng = seeded(v.id, 'spark');
    const gold = birthdays.has(v.id);
    for (let s = 0; s < given[k]; s++) {
      const g = Math.floor(rng() * glyphs) * 3;
      spark.pos.push(v.group.position.x + v.built.glyphPositions[g], v.built.glyphPositions[g + 1], v.group.position.z + v.built.glyphPositions[g + 2]);
      color.set(gold ? PALETTE.gold : mixColor(baseOf(i), 0xffffff, SPARK_WHITE));
      spark.rgb.push(color.r, color.g, color.b);
      spark.phase.push(rng() * 6);
      spark.birth.push(birthOf(i));
    }
  });
  const sparkMaterial = createSparkMaterial({ uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow });
  if (spark.birth.length > 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(spark.pos, 3));
    geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(spark.rgb, 3));
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(spark.phase, 1));
    geometry.setAttribute('aBirth', new THREE.Float32BufferAttribute(spark.birth, 1));
    const sparks = new THREE.Points(geometry, sparkMaterial);
    sparks.frustumCulled = false;
    scene.add(sparks);
  }

  return {
    setPhase(phase: SkyPhase): void {
      haloMaterial.uniforms.uAlpha.value = haloAlpha(phase);
      handle.requestRender();
    },
    animate(nowSec: number): void {
      haloMaterial.uniforms.uTime.value = nowSec;
      sparkMaterial.uniforms.uTime.value = nowSec;
    },
  };
}
```

`extras.ts`:
- Import `createDelights` and `atmosphereFor`.
- Add the function below, and call `attachDelights(handle, options.now);` right after `if (options.capture) return;`.

```ts
function attachDelights(handle: OrchardHandle, now: () => Date): void {
  const delights = createDelights(handle, now);
  const update = (): void => delights.setPhase(atmosphereFor(now()).phase);
  update();
  window.setInterval(update, RECHECK_MS);
  handle.onFrame((nowSec) => delights.animate(nowSec));
}
```

`scripts/budgets.ts:1`: `export const JS_BUDGET = 180 * 1024;`

- [ ] **Step 4: Run the units, the type check, the build and the size check**

Run: `npx vitest run > /tmp/u7.log 2>&1; tail -4 /tmp/u7.log; npx tsc --noEmit && npm run build > /dev/null 2>&1 && npm run check:size`

Expected: the tests pass, and `check:size` prints OK.

- [ ] **Step 5: Check the phone draw calls**

Run: `npx playwright test tests/e2e/walk.spec.ts -g "draw-call" --project=webgl > /tmp/e2e7.log 2>&1; grep "phone peak" /tmp/e2e7.log; tail -3 /tmp/e2e7.log`

Expected: PASS, with a peak ≤ 40. It should be no more than the baseline plus 2.

- [ ] **Step 6: Commit**

```bash
git add src/orchard scripts/budgets.ts tests/unit/orchard/delights.test.ts
git commit -m "feat(orchard): trees glow in their own halo and busy trees give off sparks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: A shooting star on release days (site)

**Files:**
- Create: `src/orchard/shooting-star.ts`
- Modify: `src/orchard/extras.ts`
- Test: `tests/unit/orchard/shooting-star.test.ts`

**Interfaces:**
- Consumes: `releasedWithin` (Task 2); `atmosphereFor` (`atmosphere.ts`); `seeded`.
- Produces:
  - Constants: `STAR_FLIGHT = 1.1`, `STAR_GAP_MIN = 20`, `STAR_GAP_MAX = 30`, `STREAK_POINTS = 12`
  - `nextGap(rng: () => number): number`
  - `starFlight(rng: () => number): { from: [number, number, number]; to: [number, number, number] }`
  - `streakAt(flight, progress: number): Float32Array` (`STREAK_POINTS × 3`)
  - `createShootingStar(handle: OrchardHandle, now: () => Date): void`

If Task 1 recorded `baseline + 3 > 40`, build the streak as 12 extra particles appended to the Task 7 spark pool instead of a separate `Points`, and ledger it. Otherwise, follow the steps below.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { nextGap, STAR_GAP_MAX, STAR_GAP_MIN, starFlight, streakAt, STREAK_POINTS } from '../../../src/orchard/shooting-star';

describe('shooting star', () => {
  it('waits 20 to 30 seconds between flights', () => {
    // #given
    const rng = seeded('gap');

    // #then
    for (let i = 0; i < 50; i++) {
      const g = nextGap(rng);
      expect(g).toBeGreaterThanOrEqual(STAR_GAP_MIN);
      expect(g).toBeLessThanOrEqual(STAR_GAP_MAX);
    }
  });

  it('flies above the horizon and draws a streak that trails behind its head', () => {
    // #given
    const flight = starFlight(seeded('flight'));

    // #when
    const mid = streakAt(flight, 0.5);

    // #then
    expect(flight.from[1]).toBeGreaterThan(20);
    expect(flight.to[1]).toBeGreaterThan(10);
    expect(mid).toHaveLength(STREAK_POINTS * 3);
    const head = [mid[0], mid[1], mid[2]];
    const tail = [mid[mid.length - 3], mid[mid.length - 2], mid[mid.length - 1]];
    const fromHead = Math.hypot(head[0] - flight.from[0], head[1] - flight.from[1], head[2] - flight.from[2]);
    const fromTail = Math.hypot(tail[0] - flight.from[0], tail[1] - flight.from[1], tail[2] - flight.from[2]);
    expect(fromHead).toBeGreaterThan(fromTail);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/unit/orchard/shooting-star.test.ts`

Expected: FAIL, unresolved import.

- [ ] **Step 3: Implement**

```ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { atmosphereFor } from './atmosphere';
import { createDiscMaterial } from './materials';
import type { OrchardHandle } from './scene';
import { releasedWithin } from './tree-traits';

export const STAR_FLIGHT = 1.1;
export const STAR_GAP_MIN = 20;
export const STAR_GAP_MAX = 30;
export const STREAK_POINTS = 12;
const STAR_RADIUS = 150;
const STREAK_LENGTH = 9;
const STAR_COLOR = 0xfff8dc;
const RECHECK_MS = 60_000;

type V3 = [number, number, number];

export function nextGap(rng: () => number): number {
  return STAR_GAP_MIN + rng() * (STAR_GAP_MAX - STAR_GAP_MIN);
}

export function starFlight(rng: () => number): { from: V3; to: V3 } {
  const azimuth = rng() * Math.PI * 2;
  const sweep = 0.35 + rng() * 0.25;
  const at = (a: number, elevation: number): V3 => [Math.sin(a) * STAR_RADIUS, STAR_RADIUS * Math.sin(elevation) * 0.6 + 8, -Math.cos(a) * STAR_RADIUS];
  return { from: at(azimuth, 0.55 + rng() * 0.35), to: at(azimuth + sweep, 0.25 + rng() * 0.15) };
}

export function streakAt(flight: { from: V3; to: V3 }, progress: number): Float32Array {
  const out = new Float32Array(STREAK_POINTS * 3);
  const dir = flight.to.map((v, k) => v - flight.from[k]);
  const length = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  for (let i = 0; i < STREAK_POINTS; i++) {
    const back = Math.max(0, progress * length - (i / (STREAK_POINTS - 1)) * STREAK_LENGTH) / length;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = flight.from[k] + dir[k] * back;
  }
  return out;
}

export function createShootingStar(handle: OrchardHandle, now: () => Date): void {
  if (handle.reducedMotion) return;
  const rng = seeded('shooting-star', now().toISOString().slice(0, 10));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAK_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(Array.from({ length: STREAK_POINTS }, (_, i) => 1.6 * (1 - i / STREAK_POINTS)), 1));
  const material = createDiscMaterial({ color: STAR_COLOR, size: 1.4, uScale: handle.ctx.uScale, uSky: handle.ctx.uSky });
  const star = new THREE.Points(geometry, material);
  star.frustumCulled = false;
  star.visible = false;
  handle.scene.add(star);

  let enabled = false;
  const check = (): void => {
    enabled = releasedWithin(handle.overview.projects, now());
    material.uniforms.uAlpha.value = atmosphereFor(now()).starAlpha;
  };
  check();
  window.setInterval(check, RECHECK_MS);

  let nextAt = -1;
  let flight = starFlight(rng);
  let started = 0;
  handle.onFrame((nowSec) => {
    if (nextAt < 0) nextAt = nowSec + nextGap(rng);
    star.position.set(handle.camera.position.x, 0, handle.camera.position.z);
    if (!star.visible) {
      if (!enabled || nowSec < nextAt) return;
      flight = starFlight(rng);
      started = nowSec;
      star.visible = true;
    }
    const progress = (nowSec - started) / STAR_FLIGHT;
    if (progress >= 1) {
      star.visible = false;
      nextAt = nowSec + nextGap(rng);
      return;
    }
    (geometry.attributes.position as THREE.BufferAttribute).copyArray(streakAt(flight, progress)).needsUpdate = true;
  });
}
```

`extras.ts`: import `createShootingStar`, and call `createShootingStar(handle, options.now);` right after `attachDelights(...)`.

- [ ] **Step 4: Run the tests and the type check**

Run: `npx vitest run tests/unit/orchard > /tmp/u8.log 2>&1; tail -4 /tmp/u8.log; npx tsc --noEmit`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/orchard tests/unit/orchard/shooting-star.test.ts
git commit -m "feat(orchard): a shooting star crosses the sky on a day something shipped

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Grow-in on the first visit (site)

**Files:**
- Create: `src/orchard/intro.ts`, `src/orchard/intro-view.ts`
- Modify:
  - `src/orchard/growth.ts:56-59` (the `seconds` argument)
  - `src/orchard/grow-view.ts:48-64` (export `prepareGrowth`)
  - `src/orchard/extras.ts`
  - `src/orchard/main.ts:46`
  - `src/orchard/scene.ts:391`
  - `src/styles/global.css:253`
- Test: `tests/unit/orchard/intro.test.ts`, `tests/unit/orchard/growth.test.ts` (add), `tests/e2e/intro.spec.ts`

**Interfaces:**
- Consumes: `fileBirths`, `glyphBirthDays`, `segmentBirthDays`, `growWindow`, `plantedAt`, `toDays`, `NOT_GROWING` (`growth.ts`); `setBirths` (`tree-view.ts`).
- Produces:
  - `growClock(elapsedSec: number, window: GrowWindow, seconds = GROW_SECONDS): number`
  - `prepareGrowth(handle: OrchardHandle, now: () => Date): { window: GrowWindow; adopt(view: TreeView, index: number): void; restore(): void }`
  - `INTRO_MS = 4000`, `INTRO_KEY = 'orchurate:grown-in'`
  - `introWanted(o: { reducedMotion: boolean; landing: boolean; grownBefore: boolean }): boolean`
  - `grownBefore(storage: Pick<Storage, 'getItem'> | null): boolean`
  - `markGrown(storage: Pick<Storage, 'setItem'> | null): void`
  - `playIntro(handle: OrchardHandle, now: () => Date, landing: boolean): void`
  - `ExtrasOptions.landing?: boolean`

- [ ] **Step 1: Write the failing tests**

`tests/unit/orchard/intro.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { grownBefore, INTRO_KEY, introWanted, markGrown } from '../../../src/orchard/intro';

describe('introWanted', () => {
  it('grows in only when landing fresh, with motion allowed, once per session', () => {
    // #then
    expect(introWanted({ reducedMotion: false, landing: true, grownBefore: false })).toBe(true);
    expect(introWanted({ reducedMotion: true, landing: true, grownBefore: false })).toBe(false);
    expect(introWanted({ reducedMotion: false, landing: false, grownBefore: false })).toBe(false);
    expect(introWanted({ reducedMotion: false, landing: true, grownBefore: true })).toBe(false);
  });
});

describe('session storage', () => {
  it('remembers the grow-in for the session', () => {
    // #given
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };

    // #when
    markGrown(storage);

    // #then
    expect(store.get(INTRO_KEY)).toBe('1');
    expect(grownBefore(storage)).toBe(true);
  });

  it('treats storage that throws or is missing as never grown, and never throws itself', () => {
    // #given
    const broken = {
      getItem: (): string | null => {
        throw new Error('denied');
      },
      setItem: (): void => {
        throw new Error('denied');
      },
    };

    // #then
    expect(grownBefore(broken)).toBe(false);
    expect(grownBefore(null)).toBe(false);
    expect(() => markGrown(broken)).not.toThrow();
  });
});
```

Add to `tests/unit/orchard/growth.test.ts`:

```ts
it('runs the same clock over a shorter span when asked', () => {
  // #given
  const window = { start: 0, end: 100 };

  // #then
  expect(growClock(2, window, 4)).toBe(50);
  expect(growClock(4, window, 4)).toBe(100);
  expect(growClock(7.5, window)).toBe(50);
});
```

`tests/e2e/intro.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('a fresh visit grows the orchard in, then the trees stand', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-intro', '', { timeout: 15_000 });
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 8_000 });
});

test('a reload in the same session does not grow in again', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 20_000 });

  // #when
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});

test('a link to a station never grows in', async ({ page }) => {
  // #when
  await page.goto('/#clearing');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});

test('any key ends the grow-in at once', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-intro', '', { timeout: 15_000 });

  // #when
  await page.keyboard.press('Shift');

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '', { timeout: 1_000 });
});

test('reduced motion never grows in', async ({ page }) => {
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // #when
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
});
```

- [ ] **Step 2: Run the units to verify they fail**

Run: `npx vitest run tests/unit/orchard/intro.test.ts tests/unit/orchard/growth.test.ts`

Expected: FAIL. `intro` can't be resolved, and `growClock` ignores its third argument.

- [ ] **Step 3: Implement**

`growth.ts`:

```ts
export function growClock(elapsedSec: number, window: GrowWindow, seconds = GROW_SECONDS): number {
  const f = Math.min(1, Math.max(0, elapsedSec / seconds));
  return window.start + f * (window.end - window.start);
}
```

`grow-view.ts`:
- Export a reusable `prepareGrowth`, built from the existing `prepare` body.
- Replace the inner `prepare`/`hidden` logic with calls to it: `const growth = prepareGrowth(handle, now);` in `start()`, and `growth.restore()` inside `finish()`.
- Keep `hidden` out of the controller.

```ts
export interface PreparedGrowth {
  window: GrowWindow;
  adopt(view: TreeView, index: number): void;
  restore(): void;
}

export function prepareGrowth(handle: OrchardHandle, now: () => Date): PreparedGrowth {
  const window_ = growWindow(handle.overview.projects, now());
  const hidden: THREE.Object3D[] = [];
  const adopt = (view: TreeView, index: number): void => {
    const project = handle.overview.projects[index];
    if (!project) return;
    const planted = plantedAt(project, window_);
    const births = fileBirths(fileCount(view.files.length, view.glyphFiles), planted, view.births, view.commits);
    setBirths(view, glyphBirthDays(view.glyphFiles, births, planted), segmentBirthDays(view.built.segmentFiles, births, planted));
    view.group.children.forEach((child) => {
      if (child !== view.points && child !== view.branches && child.visible) {
        child.visible = false;
        hidden.push(child);
      }
    });
  };
  handle.views.forEach((view, index) => adopt(view, index));
  return {
    window: window_,
    adopt,
    restore: (): void => {
      hidden.forEach((o) => (o.visible = true));
      hidden.length = 0;
    },
  };
}
```

Import `type TreeView` from `./tree-view` and `type GrowWindow` from `./growth`.

In the controller:
- `let growth: PreparedGrowth | null = null;`
- `finish()`: `growth?.restore(); growth = null;`
- `start()`: after the details load, `growth = prepareGrowth(handle, now); const window_ = growth.window;`

`src/orchard/intro.ts`:

```ts
export const INTRO_MS = 4000;
export const INTRO_KEY = 'orchurate:grown-in';

export function introWanted(o: { reducedMotion: boolean; landing: boolean; grownBefore: boolean }): boolean {
  return !o.reducedMotion && o.landing && !o.grownBefore;
}

export function grownBefore(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGrown(storage: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(INTRO_KEY, '1');
  } catch {
    return;
  }
}
```

`src/orchard/intro-view.ts`:

```ts
import { prepareGrowth } from './grow-view';
import { growClock, NOT_GROWING, toDays } from './growth';
import { grownBefore, INTRO_MS, introWanted, markGrown } from './intro';
import type { OrchardHandle } from './scene';

const ENDERS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function playIntro(handle: OrchardHandle, now: () => Date, landing: boolean): void {
  const storage = sessionStore();
  if (!introWanted({ reducedMotion: handle.reducedMotion, landing, grownBefore: grownBefore(storage) })) return;
  markGrown(storage);
  const body = document.body;
  const growth = prepareGrowth(handle, now);
  let running = true;
  let frame: number | null = null;
  const end = (): void => {
    if (!running) return;
    running = false;
    if (frame !== null) cancelAnimationFrame(frame);
    for (const name of ENDERS) document.removeEventListener(name, end, { capture: true });
    handle.ctx.uGrow.value = NOT_GROWING;
    growth.restore();
    body.removeAttribute('data-intro');
    handle.requestRender();
  };
  handle.onViewReplaced((_old, next) => {
    if (running) growth.adopt(next, handle.views.indexOf(next));
  });
  for (const name of ENDERS) document.addEventListener(name, end, { capture: true, passive: true });
  body.setAttribute('data-intro', '');
  const seconds = INTRO_MS / 1000;
  const began = performance.now();
  const tick = (t: number): void => {
    if (!running) return;
    const elapsed = (t - began) / 1000;
    handle.ctx.uGrow.value = toDays(growClock(elapsed, growth.window, seconds));
    if (elapsed >= seconds) end();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
```

`extras.ts`:
- Add `landing?: boolean;` to `ExtrasOptions`.
- After `createShootingStar(...)`, call `playIntro(handle, options.now, options.landing === true);`. It runs after the delights are created, so the halos and sparks follow `uGrow` from the start.

`main.ts:46`: `attachExtras(handle, { now: () => new Date(), landing: initial === null });`

`scene.ts:391`: append `|| body.hasAttribute('data-intro')` to the `busy` expression.

`global.css:253`: `body[data-growing] .tag, body[data-intro] .tag { display: none; }`

- [ ] **Step 4: Run the units, the type check, the build and the intro e2e**

Run: `npx vitest run > /tmp/u9.log 2>&1; tail -4 /tmp/u9.log; npx tsc --noEmit && npm run build > /dev/null 2>&1 && npx playwright test tests/e2e/intro.spec.ts tests/e2e/grow.spec.ts --project=webgl > /tmp/e2e9.log 2>&1; tail -12 /tmp/e2e9.log`

Expected: everything passes. Watch it grow still works after the `prepareGrowth` refactor.

- [ ] **Step 5: Add a unit test for adoption mid-intro (Review Focus 3)**

Add to `tests/unit/orchard/grow-view.test.ts`, using its existing fake handle:

```ts
it('adopts a tree replaced mid-intro so it follows the grow clock', () => {
  // #given  (this file's fake handle with one view)
  const growth = prepareGrowth(handle, () => new Date('2026-12-15T00:00:00Z'));
  const fresh = createTreeView(project, project.glyphs, project.commits, ctx);

  // #when
  growth.adopt(fresh, 0);

  // #then
  const births = fresh.points.geometry.getAttribute('aBirth').array as Float32Array;
  expect(Math.min(...births)).toBeGreaterThan(0);
});
```

Run: `npx vitest run tests/unit/orchard/grow-view.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src tests/unit/orchard tests/e2e/intro.spec.ts
git commit -m "feat(orchard): a first visit watches the orchard grow in, once per session

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Birthday text on the site, and the full verification

**Files:**
- Create: `src/ui/birthdays.ts`, `tests/unit/ui/birthdays.test.ts`, `tests/e2e/delights.spec.ts`
- Modify: `src/orchard/extras.ts`

**Interfaces:**
- Consumes: `isBirthday`, `ageOn` (Task 2); the `.panel-birthday` slot (Task 4); `#caption-tended` (`OrchardLayout.astro:82`).
- Produces:
  - `birthdayText(age: number): string`, which returns `turns ${age} today`
  - `tendedLine(age: number | null, tended: string): string`
  - `initBirthdays(handle: OrchardHandle, now: () => Date, doc?: Document): void`

- [ ] **Step 1: Write the failing tests**

`tests/unit/ui/birthdays.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { birthdayText, tendedLine } from '../../../src/ui/birthdays';

describe('birthday text', () => {
  it('reads turns N today, ahead of last tended', () => {
    // #then
    expect(birthdayText(2)).toBe('turns 2 today');
    expect(tendedLine(1, 'last tended today')).toBe('turns 1 today · last tended today');
    expect(tendedLine(null, 'last tended today')).toBe('last tended today');
  });
});
```

`tests/e2e/delights.spec.ts`. It injects a birthday and a release into the overview:

```ts
import { expect, test, type Page } from '@playwright/test';
import { PHONE_DRAW_CALL_BUDGET, peakDrawCallsAlongWalk } from '../helpers/draw-calls';

async function withBirthdayAndRelease(page: Page): Promise<void> {
  await page.addInitScript(() => sessionStorage.setItem('orchurate:grown-in', '1'));
  await page.route('**/data/overview.json', async (route) => {
    const res = await route.fetch();
    const overview = await res.json();
    const now = new Date();
    const yearAgo = Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth(), now.getUTCDate(), 12) / 1000;
    const first = overview.projects.find((p: { entry: { id: string } }) => p.entry.id === 'pancakemaker');
    first.firstCommit = { t: yearAgo, m: 'init' };
    first.releases = [{ name: 'v9', date: new Date(now.getTime() - 3_600_000).toISOString(), url: 'https://example.com' }];
    await route.fulfill({ response: res, json: overview });
  });
}

test('a birthday tree says so in its caption and panel', async ({ page }) => {
  // #given
  await withBirthdayAndRelease(page);
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));

  // #then
  await expect(page.locator('#caption-tended')).toContainText('turns 1 today', { timeout: 10_000 });
  await expect(page.locator('#panel-pancakemaker .panel-birthday')).toHaveText('turns 1 today');
});

test.describe('on a phone, on a release day', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget with halos, sparks and a shooting star', async ({ page }) => {
    // #given
    test.setTimeout(150_000);
    await withBirthdayAndRelease(page);
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

    // #when
    const peaks = await peakDrawCallsAlongWalk(page);

    // #then
    expect(Math.max(...peaks.values())).toBeLessThanOrEqual(PHONE_DRAW_CALL_BUDGET);
  });
});

test('share captures stay free of the delights', async ({ page }) => {
  // #given
  await withBirthdayAndRelease(page);

  // #when
  await page.goto('/capture/?id=kept');
  await expect(page.locator('body')).toHaveAttribute('data-capture-ready', 'true', { timeout: 60_000 });

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-intro', '');
  expect(await page.evaluate(() => document.body.dataset.delights ?? 'none')).toBe('none');
});
```

For the capture assertion to mean something:
- `attachDelights` in `extras.ts` sets `document.body.dataset.delights = 'on'` after it creates the layers. Add that line in this task.
- Capture never reaches `attachDelights`, because it returns early.

- [ ] **Step 2: Run the unit test to verify it fails**

Run: `npx vitest run tests/unit/ui/birthdays.test.ts`

Expected: FAIL, unresolved import.

- [ ] **Step 3: Implement**

`src/ui/birthdays.ts`:

```ts
import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { ageOn, isBirthday } from '../orchard/tree-traits';

export function birthdayText(age: number): string {
  return `turns ${age} today`;
}

export function tendedLine(age: number | null, tended: string): string {
  return age === null ? tended : `${birthdayText(age)} · ${tended}`;
}

export function initBirthdays(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const ages = new Map<string, number>();
  for (const p of handle.overview.projects) {
    if (!isBirthday(p, now())) continue;
    const age = ageOn(p, now()) ?? 0;
    ages.set(p.entry.id, age);
    const slot = doc.querySelector<HTMLElement>(`#panel-${CSS.escape(p.entry.id)} .panel-birthday`);
    if (slot) {
      slot.textContent = birthdayText(age);
      slot.hidden = false;
    }
  }
  if (ages.size === 0) return;
  const tended = doc.getElementById('caption-tended');
  const mark = ({ id }: StationDetail): void => {
    if (!tended || id === null || !ages.has(id) || tended.textContent?.startsWith('turns ')) return;
    tended.textContent = tendedLine(ages.get(id)!, tended.textContent ?? '');
  };
  window.addEventListener('orchard:station', (e) => queueMicrotask(() => mark((e as CustomEvent<StationDetail>).detail)));
  mark(handle.currentStation());
}
```

The caption listens to the same event and was registered earlier, so the `queueMicrotask` call lets it write `last tended …` first.

`extras.ts`:
- import `initBirthdays`
- call `initBirthdays(handle, options.now);` right after `initCaption(...)`
- in `attachDelights`, add `document.body.dataset.delights = 'on';` after `createDelights(...)`

- [ ] **Step 4: Run the full verification**

```bash
npx vitest run > /tmp/u10.log 2>&1; tail -4 /tmp/u10.log
npx tsc --noEmit
npm run build > /dev/null 2>&1 && npm run profile && npm run check:size
npx playwright test > /tmp/e2e10.log 2>&1; tail -20 /tmp/e2e10.log
```

Expected:
- all unit tests pass, and `tsc` is clean
- the profile images are built, and `check:size` prints OK
- all e2e tests pass

If existing e2e tests flake because the grow-in is running on `/`, add `await page.addInitScript(() => sessionStorage.setItem('orchurate:grown-in', '1'));` to that spec's `beforeEach` or helper, and ledger which files changed.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat(orchard): birthday trees say so in their caption and panel

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

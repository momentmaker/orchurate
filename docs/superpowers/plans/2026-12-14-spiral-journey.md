# Spiral Journey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the whole page one scroll-driven walk through a 3D spiral orchard: an opening title moment, one station per tree (planting order, oldest outside), and a clearing at the center. Add the caption card, dock, trail, URL that follows the walk, timeline markers, "last tended", Stroll, weather, tree voices and Watch it grow.

**Architecture:**
- Pure modules hold every decision: `spiral.ts` (layout), `walk.ts` (stations ↔ projects ↔ URLs), `camera.ts` (poses), `timeline.ts`, `weather.ts`, `voice.ts`, `growth.ts`, `stroll.ts` and `caption-layout.ts`. They are unit-tested.
- Three.js and DOM glue sits on top. `scene.ts` maps scroll to a continuous station value `t`, where 0 = opening, 1..N = trees in walk order and N+1 = clearing. It poses the camera from `t` and dispatches `orchard:station` events. The UI modules listen to those events.
- The plain list and footer stay in the HTML and show only when the orchard can't run.

**Tech Stack:** Astro 7, Three.js r187 (ShaderMaterial point sprites), TypeScript, Vitest (node environment), Playwright (projects `webgl` and `no-webgl`), tsx.

**Spec:** `docs/superpowers/specs/2026-12-14-orchurate-spiral-journey-design.md`

## Global Constraints

- **Dependencies:** no new runtime dependencies. Use the existing build, test and lint commands: `npm test`, `npx astro check`, `npm run build`, `npm run capture:og`, `npm run check:size` and `npm run test:e2e`.
- **Owner rules:**
  - No comments that restate code, and no commented-out code.
  - No floating promises: every promise is awaited or has `.catch` that warns with context.
  - Explicit return types on exported functions.
  - No `any`.
  - Tests use `// #given`, `// #when` and `// #then` comments.
  - kebab-case file names, SCREAMING_SNAKE_CASE constants.
  - Americanized English in all copy.
- **Station model:** station 0 = opening, stations 1..N = trees in walk order, station N+1 = clearing. `t` is continuous.
- **Fallback:** the page keeps working without JavaScript or WebGL. The plain list, guestbook list and footer show whenever `body[data-orchard]` is not `running` or `frozen`.
- **Audio:** no `AudioContext` is created before a user gesture (unchanged rule).
- **Reduced motion** (`prefers-reduced-motion: reduce`):
  - the camera cuts between stations with a canvas cross-fade
  - Stroll uses the same cuts
  - weather is still, with no fireflies
  - Watch it grow plays 5 stills
- **Budgets:**
  - JavaScript ≤ 165 KB gzip in total (today 150 KB + 15 KB)
  - phone draw calls ≤ 40
  - glyph budgets 20000 on phones and 60000 on desktop (unchanged)
  - target fps 30 on phones and 50 on desktop (unchanged)
  - weather particles: 600 on desktop, 200 on phones
- **Exact UI copy:**
  - opening and index: `scroll to walk in ↓`, `Projects · {n} ▾`
  - caption card: `Visit site ↗`, `Coming soon`, `GitHub`, `More ›`, `last tended {phrase}`, `germinating`
  - dock: `Plant a seed`, `Capture`, `Sound on` / `Sound off`, `Stroll`
  - clearing card: `The clearing`, `Watch it grow`, `↑ Back to the first tree`, and the credits line `Grown by momentmaker · source · MIT`
- **Commit trailer:** end every commit message with the implementing agent's own `Co-Authored-By` attribution line.

## Review Focus

1. **Tiny or odd orchards.** A grove of one tree, a project with no `firstCommit`, or no vault must still give a valid layout, camera and walk. Tested in Task 1 and Task 2.
2. **Fast flick scrolling across many stations.** The camera must not whip (turn-rate cap), and the caption must not flicker (it changes only on a station change). Tested in Task 2 and Task 7.
3. **A phone in landscape (568×320).** The chrome must not cover the scene, and the caption and dock must stay on screen. Tested in Task 6.
4. **Reopening a shared mid-walk URL.** `/#id`, `/#clearing`, `/p/<id>/` and an unknown or junk hash: the visitor lands at the right station, or at the opening, with no error. Tested in Task 8.
5. **Stroll while the visitor does something else.** Opening a panel, switching tabs, pressing a dock button, or a reduced-motion visitor: Stroll stops or pauses and never fights the visitor's scroll. Tested in Task 10.

## Decisions made while writing this plan

Every task's code was run while this plan was written: unit tests, type check, build, browser tests and share-image capture, in a scratch worktree. These calls go beyond the spec's letter:

1. **Births:** the harvest records each file's first-commit time (`births`), so Watch it grow is accurate for repos with more than 300 commits (Task 14). The spec said no new harvest data.
2. **Phone branch detail:** branch lines are hidden on phones beyond 90 units. Without this, the clearing reaches the 40 draw-call ceiling before weather and markers are added. Measured: 24 draw calls at a tree, 33 in the clearing.
3. **A quiet opening:** tree voices start at the first tree. The opening keeps only the ambient bed (Task 12).
4. **Clearing card placement:** the card sits at the bottom left on laptops (the mockup centered it), so it doesn't cover the spiral seen from above.
5. **No WebGL:** without WebGL, a shared `/#id` still opens that panel (Task 8). With the orchard running, it travels to the tree.
6. **Focus guards:** Stroll and Watch it grow ignore only Enter and Space on their own buttons. Any other key, even while their button has focus, hands control back.

---

## File Structure

Created:
- `src/orchard/spiral.ts`: walk order and spiral layout: tree positions, stations, path, vault center (pure)
- `src/orchard/walk.ts`: stations ↔ projects, station kinds, station ↔ URL (pure)
- `src/orchard/timeline.ts`: month labels, ground markers, "last tended", fresh-sap rule (pure)
- `src/orchard/markers-view.ts`: month markers drawn as ground glyphs
- `src/orchard/weather.ts`: weather kind, style and counts by season and sky phase (pure)
- `src/orchard/weather-view.ts`: the falling-particle layer around the camera
- `src/orchard/growth.ts`: file, glyph and branch birth times and the replay window (pure)
- `src/orchard/grow-view.ts`: the Watch it grow controller
- `src/ui/caption-layout.ts`: caption placement and caption content (pure)
- `src/ui/caption.ts`: the caption card
- `src/ui/trail.ts`: the trail of station dots, plus the walk announcer
- `src/ui/index-list.ts`: the collapsible project index and the phone sheet
- `src/ui/url-follow.ts`: keeps the URL on the current station
- `src/ui/stroll.ts`: the Stroll scheduler (pure part) and controller
- `src/sound/voice.ts`: tree voices from data: Euclidean rhythms, the voice mix (pure)
- `src/sound/voices.ts`: the Web Audio scheduler for tree voices
- tests next to each, under `tests/unit/**` and `tests/e2e/**`

Modified:
- `src/orchard/camera.ts`: station poses, turn cap, pointer lean, phone distance scale (replaces `pointOnPath` and `cameraPose`)
- `src/orchard/scene.ts`: spiral, stations, events, keys, density by visible trees, draw-call sample
- `src/orchard/ground.ts`: a ground disc, the path trail and the vault tint
- `src/orchard/tags.ts`: safe-area clamping
- `src/orchard/atmosphere-view.ts`: a 360° sky (stars, forest ring, fog ring, aurora arc)
- `src/orchard/atmosphere.ts`: `moonPhaseName`
- `src/orchard/extras.ts`, `src/orchard/main.ts`, `src/orchard/capture-mode.ts`, `src/orchard/life.ts`, `src/orchard/sap-view.ts`, `src/orchard/nursery.ts`, `src/orchard/nursery-view.ts`, `src/orchard/tree-builder.ts`, `src/orchard/tree-view.ts`, `src/orchard/materials.ts`, `src/orchard/capture.ts`
- `src/ui/panels.ts`, `src/ui/keys.ts`, `src/ui/capture-menu.ts`, `src/ui/sound-toggle.ts`
- `src/sound/engine.ts`
- `src/layouts/OrchardLayout.astro`, `src/styles/global.css`
- `harvest/harvest.ts`, `harvest/guestbook.ts`
- `src/lib/llms.ts`
- `scripts/capture-og.ts`, `scripts/budgets.ts`
- `README.md`

Deleted:
- `src/orchard/layout.ts` and `tests/unit/orchard/layout.test.ts`, replaced by `spiral.ts`

---

### Task 1: Spiral layout and walk order

**Files:**
- Create: `src/orchard/spiral.ts`
- Test: `tests/unit/orchard/spiral.test.ts`

**Interfaces:**
- Consumes: `OverviewProject` and `Zone` from `src/lib/types.ts`; `seedlingOverview(entry)` from `harvest/harvest.ts` (tests only).
- Produces:
  - `interface XZ { x: number; z: number }`
  - ```ts
    type Station =
      | { kind: 'opening'; anchor: XZ; outward: XZ }
      | { kind: 'tree'; project: number; tree: XZ; outward: XZ }
      | { kind: 'clearing'; center: XZ; radius: number; from: XZ }
    ```
  - `interface SpiralLayout { order: number[]; positions: XZ[]; outward: XZ[]; stations: Station[]; path: XZ[]; outerRadius: number; vaultCenter: XZ | null }`
  - `walkOrder(projects: OverviewProject[]): number[]`
  - `layoutSpiral(projects: OverviewProject[]): SpiralLayout`
  - constants `CLEARING_RADIUS = 14`, `RING_GAP = 32`, `TREE_SPACING = 22`, `TAIL = 18`, `VAULT_GAP = 26`, `VAULT_SPACING = 16`, `PATH_OFFSET = 7`, `PATH_STEP = 0.6`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/orchard/spiral.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject, Zone } from '../../../src/lib/types';
import { CLEARING_RADIUS, layoutSpiral, PATH_OFFSET, PATH_STEP, walkOrder } from '../../../src/orchard/spiral';

const project = (id: string, zone: Zone, t: number | null): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: t === null ? null : { t, m: 'init' },
});

const orchard: OverviewProject[] = [
  project('kept', 'grove', 1781476314),
  project('ehlo', 'grove', null),
  project('pancakemaker', 'grove', 1772064000),
  project('open-points', 'grove', 1795996800),
  project('meditate-cli', 'grove', 1780358400),
  project('talk-cli', 'grove', 1780876800),
  project('pilgrim-landing', 'grove', 1773619200),
  project('compound-engineering-plugin', 'vault', 1760000000),
];

const radius = (p: { x: number; z: number }): number => Math.hypot(p.x, p.z);

describe('walkOrder', () => {
  it('walks the vault first, then the grove by planting date, then trees not yet planted', () => {
    // #when
    const order = walkOrder(orchard).map((i) => orchard[i].entry.id);

    // #then
    expect(order).toEqual(['compound-engineering-plugin', 'pancakemaker', 'pilgrim-landing', 'meditate-cli', 'talk-cli', 'kept', 'open-points', 'ehlo']);
  });
});

describe('layoutSpiral', () => {
  it('places every tree the same way on every run', () => {
    // #when
    const a = layoutSpiral(orchard);
    const b = layoutSpiral(orchard);

    // #then
    expect(a.positions).toEqual(b.positions);
  });

  it('moves inward along the walk', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const radii = layout.order.map((i) => radius(layout.positions[i]));

    // #then
    radii.slice(1).forEach((r, k) => expect(r).toBeLessThan(radii[k]));
  });

  it('keeps every pair of trees at least 18 units apart', () => {
    // #given
    const { positions } = layoutSpiral(orchard);

    // #when
    let closest = Infinity;
    positions.forEach((a, i) => positions.slice(i + 1).forEach((b) => (closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z)))));

    // #then
    expect(closest).toBeGreaterThanOrEqual(18);
  });

  it('puts the entrance on the +z side, facing the opening camera', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const entrance = layout.positions[layout.order[0]];

    // #then
    expect(entrance.x).toBeCloseTo(0, 5);
    expect(entrance.z).toBeGreaterThan(CLEARING_RADIUS);
  });

  it('lists the opening, one station per tree in walk order, then the clearing', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const kinds = layout.stations.map((s) => s.kind);
    const trees = layout.stations.flatMap((s) => (s.kind === 'tree' ? [s.project] : []));

    // #then
    expect(kinds).toEqual(['opening', ...orchard.map(() => 'tree'), 'clearing']);
    expect(trees).toEqual(layout.order);
  });

  it('draws a continuous path from outside the entrance to the clearing edge', () => {
    // #given
    const layout = layoutSpiral(orchard);
    const first = layout.path[0];
    const last = layout.path[layout.path.length - 1];

    // #when
    const gaps = layout.path.slice(1).map((p, k) => Math.hypot(p.x - layout.path[k].x, p.z - layout.path[k].z));

    // #then
    expect(radius(first)).toBeGreaterThan(radius(layout.positions[layout.order[0]]));
    expect(radius(last)).toBeLessThan(CLEARING_RADIUS + PATH_OFFSET + 1);
    expect(Math.max(...gaps)).toBeLessThan(PATH_STEP * 1.5);
  });

  it('centers the vault on its trees and has no vault center without vault trees', () => {
    // #given
    const withVault = layoutSpiral(orchard);
    const groveOnly = layoutSpiral(orchard.filter((p) => p.entry.zone === 'grove'));

    // #then
    expect(withVault.vaultCenter).toEqual(withVault.positions[7]);
    expect(groveOnly.vaultCenter).toBeNull();
  });

  it('handles a single tree and an empty orchard', () => {
    // #when
    const one = layoutSpiral([project('solo', 'grove', 1)]);
    const none = layoutSpiral([]);

    // #then
    expect(one.stations.map((s) => s.kind)).toEqual(['opening', 'tree', 'clearing']);
    expect(none.stations.map((s) => s.kind)).toEqual(['opening', 'clearing']);
    expect(Number.isFinite(none.outerRadius)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/spiral.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/spiral'`.

- [ ] **Step 3: Implement the spiral**

```ts
// src/orchard/spiral.ts
import type { OverviewProject } from '../lib/types';

export interface XZ {
  x: number;
  z: number;
}

export type Station =
  | { kind: 'opening'; anchor: XZ; outward: XZ }
  | { kind: 'tree'; project: number; tree: XZ; outward: XZ }
  | { kind: 'clearing'; center: XZ; radius: number; from: XZ };

export interface SpiralLayout {
  order: number[];
  positions: XZ[];
  outward: XZ[];
  stations: Station[];
  path: XZ[];
  outerRadius: number;
  vaultCenter: XZ | null;
}

export const CLEARING_RADIUS = 14;
export const RING_GAP = 32;
export const TREE_SPACING = 22;
export const TAIL = 18;
export const VAULT_GAP = 26;
export const VAULT_SPACING = 16;
export const PATH_OFFSET = 7;
export const PATH_STEP = 0.6;
const ARC_STEP = 0.05;
const GROWTH = RING_GAP / (2 * Math.PI);

interface ArcTable {
  phi: number[];
  arc: number[];
}

function arcTable(maxArc: number): ArcTable {
  const phi = [0];
  const arc = [0];
  while (arc[arc.length - 1] < maxArc) {
    const p = phi[phi.length - 1];
    const r = CLEARING_RADIUS + GROWTH * (p + ARC_STEP / 2);
    phi.push(p + ARC_STEP);
    arc.push(arc[arc.length - 1] + Math.hypot(r, GROWTH) * ARC_STEP);
  }
  return { phi, arc };
}

function phiAt(table: ArcTable, a: number): number {
  let lo = 0;
  let hi = table.arc.length - 1;
  if (a <= 0) return 0;
  if (a >= table.arc[hi]) return table.phi[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table.arc[mid] < a) lo = mid;
    else hi = mid;
  }
  const f = (a - table.arc[lo]) / (table.arc[hi] - table.arc[lo]);
  return table.phi[lo] + f * ARC_STEP;
}

export function walkOrder(projects: OverviewProject[]): number[] {
  const indexed = projects.map((p, i) => ({ p, i }));
  const vault = indexed.filter(({ p }) => p.entry.zone === 'vault').map(({ i }) => i);
  const planted = indexed
    .filter(({ p }) => p.entry.zone === 'grove' && p.firstCommit !== null)
    .sort((a, b) => a.p.firstCommit!.t - b.p.firstCommit!.t || a.i - b.i)
    .map(({ i }) => i);
  const waiting = indexed.filter(({ p }) => p.entry.zone === 'grove' && p.firstCommit === null).map(({ i }) => i);
  return [...vault, ...planted, ...waiting];
}

export function layoutSpiral(projects: OverviewProject[]): SpiralLayout {
  const order = walkOrder(projects);
  const vaultCount = order.filter((i) => projects[i].entry.zone === 'vault').length;
  const groveCount = order.length - vaultCount;
  const groveArc = TAIL + Math.max(0, groveCount - 1) * TREE_SPACING;
  const outerArc = vaultCount > 0 ? groveArc + VAULT_GAP + (vaultCount - 1) * VAULT_SPACING : groveArc;
  const table = arcTable(outerArc + PATH_OFFSET * 2);
  const phiMax = phiAt(table, outerArc);

  const at = (arc: number): { p: XZ; n: XZ } => {
    const phi = phiAt(table, arc);
    const r = CLEARING_RADIUS + GROWTH * phi;
    const psi = phi - phiMax + Math.PI / 2;
    const n = { x: Math.cos(psi), z: Math.sin(psi) };
    return { p: { x: n.x * r, z: n.z * r }, n };
  };

  const positions: XZ[] = projects.map(() => ({ x: 0, z: 0 }));
  const outward: XZ[] = projects.map(() => ({ x: 0, z: 1 }));
  order.forEach((projectIndex, w) => {
    const arc = w < vaultCount ? outerArc - w * VAULT_SPACING : groveArc - (w - vaultCount) * TREE_SPACING;
    const { p, n } = at(arc);
    positions[projectIndex] = p;
    outward[projectIndex] = n;
  });

  const path: XZ[] = [];
  for (let a = outerArc + PATH_OFFSET; a >= 0; a -= PATH_STEP) {
    const { p, n } = at(a);
    path.push({ x: p.x + n.x * PATH_OFFSET, z: p.z + n.z * PATH_OFFSET });
  }

  const outerRadius = CLEARING_RADIUS + GROWTH * phiMax;
  const first = order[0];
  const last = order[order.length - 1];
  const stations: Station[] = [
    first === undefined
      ? { kind: 'opening', anchor: { x: 0, z: CLEARING_RADIUS }, outward: { x: 0, z: 1 } }
      : { kind: 'opening', anchor: positions[first], outward: outward[first] },
    ...order.map((i): Station => ({ kind: 'tree', project: i, tree: positions[i], outward: outward[i] })),
    { kind: 'clearing', center: { x: 0, z: 0 }, radius: outerRadius, from: last === undefined ? { x: 0, z: 1 } : outward[last] },
  ];

  const vaultTrees = order.slice(0, vaultCount).map((i) => positions[i]);
  const vaultCenter = vaultTrees.length
    ? { x: vaultTrees.reduce((n, p) => n + p.x, 0) / vaultTrees.length, z: vaultTrees.reduce((n, p) => n + p.z, 0) / vaultTrees.length }
    : null;

  return { order, positions, outward, stations, path, outerRadius, vaultCenter };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/spiral.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 5: Commit**

```bash
git add src/orchard/spiral.ts tests/unit/orchard/spiral.test.ts
git commit -m "feat(orchard): spiral layout in planting order with the vault at the entrance"
```

---

### Task 2: Walk stations and camera poses

**Files:**
- Create: `src/orchard/walk.ts`
- Modify: `src/orchard/camera.ts` (replace the whole file)
- Test: `tests/unit/orchard/walk.test.ts`, `tests/unit/orchard/camera.test.ts` (replace the whole file)

**Interfaces:**
- Consumes: `Station` and `XZ` from Task 1.
- Produces (`walk.ts`):
  - `type StationKind = 'opening' | 'tree' | 'clearing'`
  - `interface Walk { stationCount: number; stationOf: number[]; projectAt: Array<number | null> }`
  - `walkFrom(order: number[], projectCount: number): Walk`
  - `nearestStation(t: number, walk: Walk): number`
  - `stationKind(station: number, walk: Walk): StationKind`
  - `CLEARING_HASH = 'clearing'`
  - `hashForStation(station: number, walk: Walk, ids: string[]): string`, which returns a path such as `/`, `/#kept` or `/#clearing`
  - `stationForLocation(pathname: string, hash: string, walk: Walk, ids: string[]): number | null`
- Produces (`camera.ts`):
  - `type V3 = [number, number, number]`
  - `interface CameraState { t: number; target: number }`
  - `interface Pose { position: V3; lookAt: V3 }`
  - `CAMERA_DISTANCE = 18`, `CAMERA_HEIGHT = 6`, `LOOK_HEIGHT = 5.5`, `ORBIT_DEG = 20`, `OPENING_DISTANCE = 2.2`, `OPENING_HEIGHT = 9`, `OPENING_SHIFT = 9`, `CLEARING_PITCH_DEG = 60`, `CLEARING_MARGIN = 1.15`, `VFOV_DEG = 50`, `LEAN_YAW_DEG = 3`, `LEAN_PITCH_DEG = 2`
  - `clampTarget(target, count)`, `stepCamera(s, dt, rate?)`, `stepSway(amplitude, idle, dt, rate?)`, `scrollForIndex(i, count, trackTop, trackHeight, viewport)`, `indexForScroll(scrollY, count, trackTop, trackHeight, viewport)`: unchanged behavior, where `count` is now the station count
  - `distanceScaleFor(aspect: number): number`
  - `stationPose(t: number, stations: Station[], opts: { aspect: number; reducedMotion: boolean }): Pose`
  - `directionOf(from: V3, to: V3): V3`
  - `limitTurn(current: V3, target: V3, maxAngle: number): V3`
  - `leanDirection(dir: V3, yaw: number, pitch: number): V3`: positive yaw turns right and positive pitch looks up
  - `pointerLean(nx: number, ny: number): { yaw: number; pitch: number }`: `nx` and `ny` run from -1 to 1, screen-right and screen-down positive

- [ ] **Step 1: Write the failing walk tests**

```ts
// tests/unit/orchard/walk.test.ts
import { describe, expect, it } from 'vitest';
import { hashForStation, nearestStation, stationForLocation, stationKind, walkFrom } from '../../../src/orchard/walk';

const ids = ['kept', 'ehlo', 'pancakemaker'];
const walk = walkFrom([2, 0, 1], 3);

describe('walkFrom', () => {
  it('numbers trees from 1 in walk order, between the opening and the clearing', () => {
    // #then
    expect(walk.stationCount).toBe(5);
    expect(walk.stationOf).toEqual([2, 3, 1]);
    expect(walk.projectAt).toEqual([null, 2, 0, 1, null]);
  });

  it('names each station kind', () => {
    // #then
    expect([0, 1, 3, 4].map((s) => stationKind(s, walk))).toEqual(['opening', 'tree', 'tree', 'clearing']);
  });

  it('rounds and clamps to the nearest station', () => {
    // #then
    expect(nearestStation(1.49, walk)).toBe(1);
    expect(nearestStation(1.5, walk)).toBe(2);
    expect(nearestStation(-3, walk)).toBe(0);
    expect(nearestStation(9, walk)).toBe(4);
  });
});

describe('station URLs', () => {
  it('writes the opening as /, a tree as /#id and the clearing as /#clearing', () => {
    // #then
    expect(hashForStation(0, walk, ids)).toBe('/');
    expect(hashForStation(2, walk, ids)).toBe('/#kept');
    expect(hashForStation(4, walk, ids)).toBe('/#clearing');
  });

  it('reads a tree hash, the clearing hash and a project page path', () => {
    // #then
    expect(stationForLocation('/', '#kept', walk, ids)).toBe(2);
    expect(stationForLocation('/', '#clearing', walk, ids)).toBe(4);
    expect(stationForLocation('/p/pancakemaker/', '', walk, ids)).toBe(1);
  });

  it('prefers the hash over the project page path', () => {
    // #then
    expect(stationForLocation('/p/pancakemaker/', '#ehlo', walk, ids)).toBe(3);
  });

  it('ignores unknown ids, junk and plain pages', () => {
    // #then
    expect(stationForLocation('/', '#nope', walk, ids)).toBeNull();
    expect(stationForLocation('/', '#%E0%A4%A', walk, ids)).toBeNull();
    expect(stationForLocation('/', '', walk, ids)).toBeNull();
    expect(stationForLocation('/p/nope/', '', walk, ids)).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/walk.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/walk'`.

- [ ] **Step 3: Implement the walk**

```ts
// src/orchard/walk.ts
export type StationKind = 'opening' | 'tree' | 'clearing';

export interface Walk {
  stationCount: number;
  stationOf: number[];
  projectAt: Array<number | null>;
}

export const CLEARING_HASH = 'clearing';

export function walkFrom(order: number[], projectCount: number): Walk {
  const stationOf = Array<number>(projectCount).fill(-1);
  order.forEach((projectIndex, w) => {
    stationOf[projectIndex] = w + 1;
  });
  return { stationCount: order.length + 2, stationOf, projectAt: [null, ...order, null] };
}

export function nearestStation(t: number, walk: Walk): number {
  return Math.min(walk.stationCount - 1, Math.max(0, Math.round(t)));
}

export function stationKind(station: number, walk: Walk): StationKind {
  if (station <= 0) return 'opening';
  return station >= walk.stationCount - 1 ? 'clearing' : 'tree';
}

export function hashForStation(station: number, walk: Walk, ids: string[]): string {
  const kind = stationKind(station, walk);
  if (kind === 'opening') return '/';
  if (kind === 'clearing') return `/#${CLEARING_HASH}`;
  const projectIndex = walk.projectAt[station];
  return projectIndex === null ? '/' : `/#${encodeURIComponent(ids[projectIndex])}`;
}

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

export function stationForLocation(pathname: string, hash: string, walk: Walk, ids: string[]): number | null {
  const fromHash = decode(hash.replace(/^#/, ''));
  if (fromHash === CLEARING_HASH) return walk.stationCount - 1;
  const pageMatch = /^\/p\/([^/]+)\/?$/.exec(pathname);
  const fromPath = pageMatch ? decode(pageMatch[1]) : null;
  const id = fromHash && ids.includes(fromHash) ? fromHash : fromPath && ids.includes(fromPath) ? fromPath : null;
  if (id === null) return null;
  const station = walk.stationOf[ids.indexOf(id)];
  return station > 0 ? station : null;
}
```

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run tests/unit/orchard/walk.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Replace the camera tests**

```ts
// tests/unit/orchard/camera.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import {
  CAMERA_DISTANCE, clampTarget, directionOf, distanceScaleFor, indexForScroll, LOOK_HEIGHT, leanDirection, limitTurn, ORBIT_DEG,
  pointerLean, scrollForIndex, stationPose, stepCamera, stepSway, VFOV_DEG, type V3,
} from '../../../src/orchard/camera';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const stations = layout.stations;
const opts = { aspect: 16 / 10, reducedMotion: false };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.sqrt(dot(a, a));
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, dot(a, b) / (len(a) * len(b))));

describe('camera easing and scroll mapping', () => {
  it('clamps targets to the stations', () => {
    // #then
    expect(clampTarget(-1, 3)).toBe(0);
    expect(clampTarget(9, 3)).toBe(2);
    expect(clampTarget(5, 0)).toBe(0);
  });

  it('eases toward the target without overshooting', () => {
    // #given
    let s = { t: 0, target: 2 };

    // #when
    for (let i = 0; i < 60; i++) s = stepCamera(s, 1 / 60);

    // #then
    expect(s.t).toBeGreaterThan(1.9);
    expect(s.t).toBeLessThanOrEqual(2);
  });

  it('round-trips scroll positions and station indices', () => {
    // #when
    const y = scrollForIndex(3, 8, 0, 4000, 800);

    // #then
    expect(indexForScroll(y, 8, 0, 4000, 800)).toBeCloseTo(3);
  });

  it('fades sway in when idle and out on input', () => {
    // #then
    expect(stepSway(0, true, 1)).toBeGreaterThan(0);
    expect(stepSway(1, false, 1)).toBeLessThan(1);
  });
});

describe('stationPose', () => {
  it('stands outside a tree, looking at it, when exactly at its station', () => {
    // #given
    const st = stations[2];
    if (st.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const pose = stationPose(2, stations, opts);

    // #then
    expect(pose.lookAt).toEqual([st.tree.x, LOOK_HEIGHT, st.tree.z]);
    expect(Math.hypot(pose.position[0] - st.tree.x, pose.position[2] - st.tree.z)).toBeCloseTo(CAMERA_DISTANCE);
    expect(pose.position[0] - st.tree.x).toBeCloseTo(st.outward.x * CAMERA_DISTANCE);
  });

  it('orbits part way around the tree while lingering at it', () => {
    // #given
    const st = stations[2];
    if (st.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const pose = stationPose(2.1, stations, opts);
    const offset: V3 = [pose.position[0] - st.tree.x, 0, pose.position[2] - st.tree.z];

    // #then
    expect(angle(offset, [st.outward.x, 0, st.outward.z])).toBeCloseTo(0.1 * 2 * ((ORBIT_DEG * Math.PI) / 180), 5);
    expect(len(offset)).toBeCloseTo(CAMERA_DISTANCE);
  });

  it('never jumps between neighboring scroll positions', () => {
    // #given
    let previous = stationPose(0, stations, opts);
    let largest = 0;

    // #when
    for (let t = 0.01; t <= stations.length - 1; t += 0.01) {
      const pose = stationPose(t, stations, opts);
      largest = Math.max(largest, len(sub(pose.position, previous.position)));
      previous = pose;
    }

    // #then
    expect(largest).toBeLessThan(3);
  });

  it('opens with the first tree right of center', () => {
    // #given
    const first = stations[1];
    if (first.kind !== 'tree') throw new Error('expected a tree station');
    const pose = stationPose(0, stations, opts);
    const forward = directionOf(pose.position, pose.lookAt);
    const right: V3 = [-forward[2], 0, forward[0]];

    // #when
    const side = dot(sub([first.tree.x, 0, first.tree.z], pose.position), right);

    // #then
    expect(side).toBeGreaterThan(0);
  });

  it('frames every tree from the clearing on wide and tall screens', () => {
    for (const aspect of [0.46, 1, 1.9]) {
      // #given
      const pose = stationPose(stations.length - 1, stations, { aspect, reducedMotion: false });
      const forward = directionOf(pose.position, pose.lookAt);
      const halfV = (VFOV_DEG / 2) * (Math.PI / 180);
      const half = Math.min(halfV, Math.atan(Math.tan(halfV) * aspect));

      // #when
      const widest = Math.max(...layout.positions.map((p) => angle(sub([p.x, 0, p.z], pose.position), forward)));

      // #then
      expect(widest).toBeLessThan(half);
    }
  });

  it('snaps to the nearest station without orbiting under reduced motion', () => {
    // #when
    const pose = stationPose(2.4, stations, { ...opts, reducedMotion: true });

    // #then
    expect(pose).toEqual(stationPose(2, stations, opts));
  });

  it('survives an orchard with no trees', () => {
    // #given
    const empty = layoutSpiral([]).stations;

    // #when
    const pose = stationPose(0.5, empty, opts);

    // #then
    expect(pose.position.every(Number.isFinite)).toBe(true);
  });
});

describe('camera helpers', () => {
  it('pulls the camera back on tall screens, up to a cap', () => {
    // #then
    expect(distanceScaleFor(1.6)).toBe(1);
    expect(distanceScaleFor(0.6)).toBeGreaterThan(1.2);
    expect(distanceScaleFor(0.1)).toBe(1.7);
  });

  it('turns by at most the allowed angle', () => {
    // #when
    const turned = limitTurn([0, 0, -1], [1, 0, 0], 0.2);

    // #then
    expect(angle(turned, [0, 0, -1])).toBeCloseTo(0.2);
    expect(limitTurn([0, 0, -1], [0.05, 0, -1], 0.2)).toEqual([0.05, 0, -1].map((v) => v / Math.hypot(0.05, 1)));
  });

  it('leans right for positive yaw and up for positive pitch', () => {
    // #when
    const right = leanDirection([0, 0, -1], 0.1, 0);
    const up = leanDirection([0, 0, -1], 0, 0.1);

    // #then
    expect(right[0]).toBeGreaterThan(0);
    expect(up[1]).toBeGreaterThan(0);
  });

  it('leans toward the pointer by at most 3° yaw and 2° pitch', () => {
    // #when
    const lean = pointerLean(1, 1);

    // #then
    expect(lean.yaw).toBeCloseTo((3 * Math.PI) / 180);
    expect(lean.pitch).toBeCloseTo((-2 * Math.PI) / 180);
  });
});
```

- [ ] **Step 6: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/camera.test.ts`
Expected: FAIL. The new exports (`stationPose`, `directionOf`, …) do not exist yet.

- [ ] **Step 7: Replace `src/orchard/camera.ts`**

```ts
// src/orchard/camera.ts
import type { Station } from './spiral';

export type V3 = [number, number, number];

export interface CameraState {
  t: number;
  target: number;
}

export interface Pose {
  position: V3;
  lookAt: V3;
}

export const CAMERA_DISTANCE = 18;
export const CAMERA_HEIGHT = 6;
export const LOOK_HEIGHT = 5.5;
export const ORBIT_DEG = 20;
export const OPENING_DISTANCE = 2.2;
export const OPENING_HEIGHT = 9;
export const OPENING_SHIFT = 9;
export const CLEARING_PITCH_DEG = 60;
export const CLEARING_MARGIN = 1.15;
export const VFOV_DEG = 50;
export const LEAN_YAW_DEG = 3;
export const LEAN_PITCH_DEG = 2;
const RAD = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function clampTarget(target: number, count: number): number {
  return clamp(target, 0, Math.max(0, count - 1));
}

export function stepCamera(s: CameraState, dt: number, rate = 4): CameraState {
  const k = 1 - Math.exp(-dt * rate);
  return { t: s.t + (s.target - s.t) * k, target: s.target };
}

export function stepSway(amplitude: number, idle: boolean, dt: number, rate = 0.8): number {
  const k = 1 - Math.exp(-dt * rate);
  return amplitude + ((idle ? 1 : 0) - amplitude) * k;
}

export function scrollForIndex(i: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return trackTop;
  const travel = Math.max(0, trackHeight - viewport);
  return trackTop + (clampTarget(i, count) / (count - 1)) * travel;
}

export function indexForScroll(scrollY: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return 0;
  const travel = Math.max(1, trackHeight - viewport);
  const progress = clamp((scrollY - trackTop) / travel, 0, 1);
  return progress * (count - 1);
}

export function distanceScaleFor(aspect: number): number {
  return aspect >= 1 ? 1 : Math.min(1.7, 1 + (1 - aspect) * 0.9);
}

function treePose(tree: { x: number; z: number }, outward: { x: number; z: number }, alpha: number, scale: number): Pose {
  const d = CAMERA_DISTANCE * scale;
  const c = Math.cos(alpha);
  const s = Math.sin(alpha);
  const ox = outward.x * c - outward.z * s;
  const oz = outward.x * s + outward.z * c;
  return { position: [tree.x + ox * d, CAMERA_HEIGHT + (scale - 1) * 2, tree.z + oz * d], lookAt: [tree.x, LOOK_HEIGHT, tree.z] };
}

function poseAt(station: Station, t: number, index: number, aspect: number, reducedMotion: boolean): Pose {
  const scale = distanceScaleFor(aspect);
  if (station.kind === 'tree') {
    const orbit = ORBIT_DEG * RAD;
    const alpha = reducedMotion ? 0 : clamp((t - index) * 2 * orbit, -orbit, orbit);
    return treePose(station.tree, station.outward, alpha, scale);
  }
  if (station.kind === 'opening') {
    const d = CAMERA_DISTANCE * OPENING_DISTANCE * scale;
    const { anchor, outward } = station;
    const right = { x: outward.z, z: -outward.x };
    return {
      position: [anchor.x + outward.x * d, OPENING_HEIGHT, anchor.z + outward.z * d],
      lookAt: [anchor.x - right.x * OPENING_SHIFT * scale, LOOK_HEIGHT, anchor.z - right.z * OPENING_SHIFT * scale],
    };
  }
  const halfV = (VFOV_DEG / 2) * RAD;
  const half = Math.min(halfV, Math.atan(Math.tan(halfV) * aspect));
  const dist = (station.radius * CLEARING_MARGIN) / Math.tan(half);
  const pitch = CLEARING_PITCH_DEG * RAD;
  return {
    position: [
      station.center.x + station.from.x * dist * Math.cos(pitch),
      dist * Math.sin(pitch),
      station.center.z + station.from.z * dist * Math.cos(pitch),
    ],
    lookAt: [station.center.x, 0, station.center.z],
  };
}

function blendPolar(a: V3, b: V3, f: number): V3 {
  const ra = Math.hypot(a[0], a[2]);
  const rb = Math.hypot(b[0], b[2]);
  const aa = Math.atan2(a[2], a[0]);
  let delta = Math.atan2(b[2], b[0]) - aa;
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  const r = ra + (rb - ra) * f;
  const ang = aa + delta * f;
  return [Math.cos(ang) * r, a[1] + (b[1] - a[1]) * f, Math.sin(ang) * r];
}

const lerp3 = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

export function stationPose(t: number, stations: Station[], opts: { aspect: number; reducedMotion: boolean }): Pose {
  const last = stations.length - 1;
  const clamped = clamp(t, 0, last);
  if (opts.reducedMotion || last === 0) {
    const k = Math.round(clamped);
    return poseAt(stations[k], k, k, opts.aspect, true);
  }
  const k = Math.min(Math.floor(clamped), last - 1);
  const a = poseAt(stations[k], clamped, k, opts.aspect, false);
  const b = poseAt(stations[k + 1], clamped, k + 1, opts.aspect, false);
  const f = smooth(0.2, 0.8, clamped - k);
  if (f === 0) return a;
  if (f === 1) return b;
  return { position: blendPolar(a.position, b.position, f), lookAt: lerp3(a.lookAt, b.lookAt, f) };
}

const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export function directionOf(from: V3, to: V3): V3 {
  return normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
}

export function limitTurn(current: V3, target: V3, maxAngle: number): V3 {
  const a = normalize(current);
  const b = normalize(target);
  const cos = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const angle = Math.acos(cos);
  if (angle <= maxAngle || angle < 1e-6) return b;
  const sin = Math.sin(angle);
  const wa = Math.sin(angle - maxAngle) / sin;
  const wb = Math.sin(maxAngle) / sin;
  return normalize([a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]);
}

export function leanDirection(dir: V3, yaw: number, pitch: number): V3 {
  const d = normalize(dir);
  const azimuth = Math.atan2(d[0], -d[2]) + yaw;
  const elevation = clamp(Math.asin(clamp(d[1], -1, 1)) + pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  return [Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), -Math.cos(elevation) * Math.cos(azimuth)];
}

export function pointerLean(nx: number, ny: number): { yaw: number; pitch: number } {
  return { yaw: clamp(nx, -1, 1) * LEAN_YAW_DEG * RAD, pitch: -clamp(ny, -1, 1) * LEAN_PITCH_DEG * RAD };
}
```

- [ ] **Step 8: Run the camera and walk tests**

Run: `npx vitest run tests/unit/orchard/camera.test.ts tests/unit/orchard/walk.test.ts`
Expected: PASS (all 22 tests).

- [ ] **Step 9: Commit**

The scene still imports `cameraPose`, so `astro check` fails until Task 3. Commit the pure modules only. The type errors in `scene.ts` are fixed in the next task, and no build runs in between.

```bash
git add src/orchard/walk.ts src/orchard/camera.ts tests/unit/orchard/walk.test.ts tests/unit/orchard/camera.test.ts
git commit -m "feat(orchard): walk stations and spiral camera poses with turn cap and pointer lean"
```

---

### Task 3: The scene walks the spiral

**Files:**
- Modify: `src/orchard/scene.ts` (replace the whole file), `src/orchard/ground.ts` (replace the whole file), `src/orchard/tags.ts`, `src/orchard/extras.ts:21-62`, `src/orchard/capture-mode.ts`, `src/orchard/main.ts`, `src/layouts/OrchardLayout.astro` (the closing `<script>`), `src/styles/global.css`
- Delete: `src/orchard/layout.ts`, `tests/unit/orchard/layout.test.ts`
- Test:
  - unit: `tests/unit/orchard/tags.test.ts` (create), `tests/unit/orchard/capture-mode.test.ts` (modify)
  - browser: `tests/e2e/walk.spec.ts` (create), `tests/e2e/review-fixes.spec.ts` (modify the touch test)

**Interfaces:**
- Consumes:
  - `layoutSpiral`, `SpiralLayout` and `walkOrder` (Task 1)
  - `walkFrom`, `nearestStation`, `stationKind`, `Walk` and `StationKind` (Task 2)
  - `stationPose`, `directionOf`, `limitTurn`, `leanDirection` and `pointerLean` (Task 2)
- Produces:
  - `interface ScreenPoint { x: number; y: number; r: number; visible: boolean }`: `r` is the canopy's on-screen radius in pixels
  - `interface StationDetail { station: number; kind: StationKind; id: string | null }`
  - **New `OrchardHandle` members:**
    - `layout: SpiralLayout` and `walk: Walk`
    - `cameraT()` now returns the continuous station value
    - `screenOf(projectIndex): ScreenPoint`, the canopy center in canvas CSS pixels
    - `gotoStation(station: number, instant?: boolean): void`
    - `currentStation(): StationDetail`, the latest reported station
    - `loadAllDetails(onProgress?: (loaded: number, total: number) => void): Promise<void>`
    - `onBeforeRender(cb: (camera: THREE.PerspectiveCamera) => void)`
  - **Option changes:** `OrchardOptions.fixedTarget` is now a station number, and `distanceScale` is removed.
  - **Window events:**
    - dispatched: `orchard:station` with `StationDetail`, whenever the nearest station changes, including once at startup
    - handled: `orchard:goto` with `{ station: number; instant?: boolean }`
  - **Body attributes:** `data-station` (a number), `data-walk` (`opening` | `tree` | `clearing`), and `data-draw-calls` (sampled every 30 frames)
  - **Keys:** ← → ↑ ↓ move one station; Home and End go to the opening and the clearing.
  - `startOrchard(): Promise<OrchardState>` now resolves to the final state.
  - `tags.ts`:
    - `interface SafeInsets { top: number; right: number; bottom: number; left: number }`
    - `tagInsets(width: number): SafeInsets`
    - `clampToSafe(x: number, y: number, w: number, h: number, insets: SafeInsets): { x: number; y: number }`
  - `capture-mode.ts`: `interface CaptureFraming { station: number; needsDetail: boolean; projectIndex: number | null }`

- [ ] **Step 1: Write the failing unit tests**

```ts
// tests/unit/orchard/tags.test.ts
import { describe, expect, it } from 'vitest';
import { clampToSafe, tagInsets } from '../../../src/orchard/tags';

describe('tag safe area', () => {
  it('keeps the wordmark row and the dock clear on a laptop', () => {
    // #when
    const insets = tagInsets(1440);

    // #then
    expect(insets.top).toBeGreaterThanOrEqual(56);
    expect(insets.bottom).toBeGreaterThanOrEqual(72);
  });

  it('keeps the caption and dock clear on a phone', () => {
    // #then
    expect(tagInsets(390).bottom).toBeGreaterThanOrEqual(190);
  });

  it('clamps an anchor that falls under the header or past the edges', () => {
    // #given
    const insets = { top: 60, right: 80, bottom: 80, left: 80 };

    // #when
    const p = clampToSafe(10, 20, 1000, 800, insets);
    const q = clampToSafe(990, 790, 1000, 800, insets);

    // #then
    expect(p).toEqual({ x: 80, y: 60 });
    expect(q).toEqual({ x: 920, y: 720 });
  });
});
```

Replace the two framing tests in `tests/unit/orchard/capture-mode.test.ts`. Also change its import line to `import { captureFraming, captureTime } from '../../../src/orchard/capture-mode';`.

```ts
  it('frames a project at its walk station and waits for its detail', () => {
    // #when
    const framing = captureFraming('c', overview);

    // #then
    expect(framing).toEqual({ station: 3, needsDetail: true, projectIndex: 2 });
    expect(captureFraming('b', overview).needsDetail).toBe(false);
  });

  it('frames the whole spiral from the clearing for home and unknown ids', () => {
    // #when
    const home = captureFraming('home', overview);

    // #then
    expect(home).toEqual({ station: 4, needsDetail: false, projectIndex: null });
    expect(captureFraming('nope', overview).projectIndex).toBeNull();
  });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/tags.test.ts tests/unit/orchard/capture-mode.test.ts`
Expected: FAIL. `tagInsets` is not exported, and the framing objects still carry `index` and `distanceScale`.

- [ ] **Step 3: Add the safe area to `src/orchard/tags.ts`**

Append to the file:

```ts
export interface SafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const PHONE_WIDTH = 720;

export function tagInsets(width: number): SafeInsets {
  return width <= PHONE_WIDTH ? { top: 56, right: 70, bottom: 200, left: 70 } : { top: 64, right: 90, bottom: 80, left: 90 };
}

export function clampToSafe(x: number, y: number, w: number, h: number, insets: SafeInsets): { x: number; y: number } {
  return {
    x: Math.min(w - insets.right, Math.max(insets.left, x)),
    y: Math.min(h - insets.bottom, Math.max(insets.top, y)),
  };
}
```

- [ ] **Step 4: Frame captures by station in `src/orchard/capture-mode.ts`**

Replace `HOME_DISTANCE_SCALE`, `CaptureFraming` and `captureFraming` with the following, and add the imports:

```ts
import { walkOrder } from './spiral';
import { walkFrom } from './walk';

export interface CaptureFraming {
  station: number;
  needsDetail: boolean;
  projectIndex: number | null;
}

export function captureFraming(id: string, overview: Overview): CaptureFraming {
  const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
  const i = overview.projects.findIndex((p) => p.entry.id === id);
  if (i < 0) return { station: walk.stationCount - 1, needsDetail: false, projectIndex: null };
  return { station: walk.stationOf[i], needsDetail: overview.projects[i].hasDetail, projectIndex: i };
}
```

In `startCapture`, pass `fixedTarget: framing.station` and remove the `distanceScale` option. Compare detail indices against the project index:

```ts
    onDetailLoaded: (index) => {
      if (index === framing.projectIndex) markReady();
    },
    onDetailFailed: (index, err) => {
      if (index === framing.projectIndex) body.dataset.captureError = String(err);
    },
```

- [ ] **Step 5: Run the unit tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/tags.test.ts tests/unit/orchard/capture-mode.test.ts`
Expected: PASS.

- [ ] **Step 6: Replace `src/orchard/ground.ts`**

The ground is a disc of dots under the spiral, plus the path trail and a violet tint under the seed vault. That is three draw calls.

```ts
// src/orchard/ground.ts
import * as THREE from 'three';
import { createDiscMaterial } from './materials';
import { PALETTE } from './seasons';
import type { SpiralLayout } from './spiral';
import type { ViewContext } from './tree-view';

const MARGIN = 28;
const VAULT_RADIUS = 10;
const PATH_COLOR = 0x5fd4ff;

function points(positions: number[], sizes: number[], color: number, size: number, ctx: ViewContext): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  return new THREE.Points(geometry, createDiscMaterial({ color, size, uScale: ctx.uScale, uSky: ctx.uSky }));
}

export function createGround(layout: SpiralLayout, ctx: ViewContext, isPhone: boolean): THREE.Group {
  const step = isPhone ? 2 : 1.4;
  const radius = layout.outerRadius + MARGIN;
  const disc: number[] = [];
  const discSizes: number[] = [];
  const vault: number[] = [];
  const vaultSizes: number[] = [];
  for (let x = -radius; x <= radius; x += step) {
    for (let z = -radius; z <= radius; z += step) {
      const r = Math.hypot(x, z);
      if (r > radius) continue;
      const nearVault = layout.vaultCenter !== null && Math.hypot(x - layout.vaultCenter.x, z - layout.vaultCenter.z) < VAULT_RADIUS;
      (nearVault ? vault : disc).push(x, 0, z);
      (nearVault ? vaultSizes : discSizes).push(0.6 + 0.4 * (1 - r / radius));
    }
  }
  const trail: number[] = [];
  for (const p of layout.path) trail.push(p.x, 0.02, p.z);

  const group = new THREE.Group();
  group.add(points(disc, discSizes, PALETTE.ground, 0.12, ctx));
  group.add(points(trail, Array(trail.length / 3).fill(1), PATH_COLOR, 0.16, ctx));
  if (vault.length) group.add(points(vault, vaultSizes, PALETTE.vault, 0.12, ctx));
  return group;
}
```

- [ ] **Step 7: Replace `src/orchard/scene.ts`**

```ts
// src/orchard/scene.ts
import * as THREE from 'three';
import type { Overview, OverviewProject } from '../lib/types';
import { drawAtlas } from './atlas-draw';
import { layoutAtlas } from './atlas-layout';
import {
  directionOf, indexForScroll, leanDirection, limitTurn, pointerLean, scrollForIndex, stationPose, stepCamera, stepSway,
  type CameraState, type V3,
} from './camera';
import { createGround } from './ground';
import { createDetailLoader } from './loader';
import { hitTest, type HitCandidate } from './picking';
import { createQualityController, densityForBudget, glyphBudget, targetFpsFor } from './quality';
import { layoutSpiral, type SpiralLayout } from './spiral';
import { clampToSafe, createTags, placeTag, tagInsets } from './tags';
import { createTreeView, disposeTreeView, setHighlight, type TreeView, type ViewContext } from './tree-view';
import { nearestStation, stationKind, walkFrom, type StationKind, type Walk } from './walk';

export type OrchardState = 'running' | 'frozen' | 'unavailable';

export interface ScreenPoint {
  x: number;
  y: number;
  r: number;
  visible: boolean;
}

export interface StationDetail {
  station: number;
  kind: StationKind;
  id: string | null;
}

export interface OrchardHandle {
  overview: Overview;
  views: TreeView[];
  scene: THREE.Scene;
  ctx: ViewContext;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  canvasHost: HTMLElement;
  layout: SpiralLayout;
  walk: Walk;
  isPhone: boolean;
  reducedMotion: boolean;
  requestRender(): void;
  cameraT(): number;
  density(): number;
  screenOf(projectIndex: number): ScreenPoint;
  gotoStation(station: number, instant?: boolean): void;
  currentStation(): StationDetail;
  loadAllDetails(onProgress?: (loaded: number, total: number) => void): Promise<void>;
  onFrame(cb: (nowSec: number, dt: number, visible: Set<number>) => void): void;
  onBeforeRender(cb: (camera: THREE.PerspectiveCamera) => void): void;
  onViewReplaced(cb: (oldView: TreeView, newView: TreeView) => void): void;
  addClickHandler(fn: (x: number, y: number) => boolean): void;
}

export interface OrchardOptions {
  fixedTarget?: number;
  onDetailLoaded?: (index: number) => void;
  onDetailFailed?: (index: number, err: unknown) => void;
  canvasHost: HTMLElement;
  track: HTMLElement;
  tagHost: HTMLElement;
  overview: Overview;
  reducedMotion: boolean;
  onState: (s: OrchardState) => void;
}

const IDLE_MS = 6000;
const STATION_VH = 45;
const VISIBLE_RANGE = 2.5;
const TAG_RANGE = 2.5;
const MAX_TURN_PER_SEC = 1.6;
const LEAN_RATE = 3;
const SWAY_YAW = 0.06;
const DRAW_CALL_SAMPLE_FRAMES = 30;
const FADE_CLASS = 'station-fade';
const PHONE_BRANCH_LOD = 90;

export async function createOrchard(opts: OrchardOptions): Promise<OrchardHandle> {
  const { canvasHost, track, tagHost, overview, reducedMotion, onState } = opts;
  const projects = overview.projects;
  const layout = layoutSpiral(projects);
  const walk = walkFrom(layout.order, projects.length);
  track.style.height = `${100 + Math.max(0, walk.stationCount - 1) * STATION_VH}vh`;

  const atlas = layoutAtlas(overview.charset);
  const texture = new THREE.CanvasTexture(await drawAtlas(atlas));
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x03060c);
  const canvas = renderer.domElement;
  canvasHost.appendChild(canvas);

  const isPhone = window.matchMedia('(pointer: coarse)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  const ctx: ViewContext = { atlas, texture, uScale: { value: 400 }, uSky: { value: 1 } };
  scene.add(createGround(layout, ctx, isPhone));
  const anomalyFor = (p: OverviewProject) =>
    overview.anomaly && overview.anomaly.projectId === p.entry.id
      ? { glyphIndex: overview.anomaly.glyphIndex, char: overview.anomaly.char }
      : null;

  const views: TreeView[] = projects.map((p, i) => {
    const view = createTreeView(p, p.glyphs, p.commits, ctx, { anomaly: anomalyFor(p) });
    view.group.position.set(layout.positions[i].x, 0, layout.positions[i].z);
    scene.add(view.group);
    return view;
  });
  const tags = createTags(tagHost, projects);

  const frameCallbacks: Array<(nowSec: number, dt: number, visible: Set<number>) => void> = [];
  const replacedCallbacks: Array<(oldView: TreeView, newView: TreeView) => void> = [];
  const beforeRenderCallbacks: Array<(camera: THREE.PerspectiveCamera) => void> = [];
  const clickHandlers: Array<(x: number, y: number) => boolean> = [];

  const quality = createQualityController({ targetFps: targetFpsFor(isPhone), minDensity: 0.25 });
  const budget = glyphBudget(isPhone);
  let counted: number[] = views.map((_, i) => i);
  const applyDensity = (): void => {
    const total = counted.reduce((n, i) => n + views[i].glyphCount, 0);
    const density = densityForBudget(total, budget) * quality.density();
    for (const v of views) v.points.geometry.setDrawRange(0, Math.max(1, Math.floor(v.glyphCount * density)));
  };
  applyDensity();

  const trackTop = (): number => track.getBoundingClientRect().top + window.scrollY;
  const currentTarget = (): number =>
    opts.fixedTarget ?? indexForScroll(window.scrollY, walk.stationCount, trackTop(), track.offsetHeight, window.innerHeight);

  let cam: CameraState = { t: currentTarget(), target: currentTarget() };
  let heading: V3 | null = null;
  let snapNext = true;
  let lean = { yaw: 0, pitch: 0 };
  let leanTarget = { yaw: 0, pitch: 0 };
  let last = performance.now();
  let lastInput = last;
  let swayAmplitude = 0;
  let hovered: number | null = null;
  let listLit: number | null = null;
  let renderQueued = false;
  let lastStation: number | null = null;
  let lastDetail: StationDetail = { station: 0, kind: 'opening', id: null };
  let visibleKey = '';
  let frameCount = 0;

  const loader = createDetailLoader(async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
  });

  const requestRender = (): void => {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame((now) => {
      renderQueued = false;
      frame(now);
    });
  };

  const gotoStation = (station: number, instant = false): void => {
    const s = Math.min(walk.stationCount - 1, Math.max(0, Math.round(station)));
    if (instant) snapNext = true;
    window.scrollTo({
      top: scrollForIndex(s, walk.stationCount, trackTop(), track.offsetHeight, window.innerHeight),
      behavior: reducedMotion || instant ? 'auto' : 'smooth',
    });
    requestRender();
  };

  const settled = new Set<number>();
  const upgrade = async (i: number): Promise<void> => {
    const project = projects[i];
    if (!project || !project.hasDetail || views[i].detailLoaded) return;
    const detail = await loader.load(project.entry.id);
    if (views[i].detailLoaded) return;
    if (!detail) throw new Error(`the detail for ${project.entry.id} is unavailable`);
    const old = views[i];
    const next = createTreeView(project, detail.glyphs, detail.commits, ctx, { anomaly: anomalyFor(project), files: detail.files });
    next.detailLoaded = true;
    next.group.position.copy(old.group.position);
    scene.remove(old.group);
    disposeTreeView(old);
    scene.add(next.group);
    views[i] = next;
    opts.onDetailLoaded?.(i);
    if (hovered === i || listLit === i) setHighlight(next, true);
    replacedCallbacks.forEach((cb) => cb(old, next));
    applyDensity();
    requestRender();
  };
  const tryUpgrade = (i: number | null | undefined): void => {
    if (i === null || i === undefined || settled.has(i)) return;
    settled.add(i);
    upgrade(i).catch((err: unknown) => {
      console.warn(`orchurate: could not load the detail for ${projects[i]?.entry.id}`, err);
      opts.onDetailFailed?.(i, err);
    });
  };

  const loadAllDetails = async (onProgress?: (loaded: number, total: number) => void): Promise<void> => {
    const wanted = projects.map((p, i) => (p.hasDetail ? i : -1)).filter((i) => i >= 0);
    let loaded = 0;
    onProgress?.(0, wanted.length);
    await Promise.all(
      wanted.map(async (i) => {
        settled.add(i);
        try {
          await upgrade(i);
        } catch (err) {
          console.warn(`orchurate: could not load the detail for ${projects[i].entry.id}`, err);
          opts.onDetailFailed?.(i, err);
        }
        loaded += 1;
        onProgress?.(loaded, wanted.length);
      }),
    );
  };

  const indexOfId = (id: string | null): number | null => (id === null ? null : projects.findIndex((p) => p.entry.id === id));

  const projected = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const right = new THREE.Vector3();
  const screenOf = (i: number): ScreenPoint => {
    const v = views[i];
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(Math.max(v.built.radius * 0.8, 0.8));
    projected.set(v.group.position.x, v.built.height * 0.6, v.group.position.z);
    edge.copy(projected).add(right).project(camera);
    projected.project(camera);
    const x = ((projected.x + 1) / 2) * w;
    return {
      x,
      y: ((1 - projected.y) / 2) * h,
      r: Math.abs(((edge.x + 1) / 2) * w - x),
      visible: projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1,
    };
  };

  const updateTags = (w: number, h: number): void => {
    const insets = tagInsets(w);
    const atOpening = cam.t < 0.5;
    const atClearing = cam.t > walk.stationCount - 1.5;
    views.forEach((v, i) => {
      projected.set(v.group.position.x, v.built.height + 0.8, v.group.position.z).project(camera);
      const near = atClearing || Math.abs(walk.stationOf[i] - cam.t) < TAG_RANGE;
      const onScreen = projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
      const p = clampToSafe(((projected.x + 1) / 2) * w, ((1 - projected.y) / 2) * h, w, h, insets);
      placeTag(tags[i], p.x, p.y, !atOpening && near && onScreen);
    });
  };

  const candidates = (w: number, h: number): HitCandidate[] =>
    views.map((v) => {
      const center = new THREE.Vector3(v.group.position.x, v.built.height * 0.55, v.group.position.z);
      const edge = center.clone().add(new THREE.Vector3(Math.max(v.built.radius, 0.8), 0, 0));
      const depth = center.distanceTo(camera.position);
      center.project(camera);
      edge.project(camera);
      const x = ((center.x + 1) / 2) * w;
      const y = ((1 - center.y) / 2) * h;
      const r = Math.abs(((edge.x + 1) / 2) * w - x) * 1.1;
      return { id: v.id, x, y, r, depth };
    });

  const setHovered = (index: number | null): void => {
    if (index === hovered) return;
    if (hovered !== null && hovered !== listLit) setHighlight(views[hovered], false);
    hovered = index;
    if (hovered !== null) setHighlight(views[hovered], true);
    canvas.style.cursor = hovered === null ? '' : 'pointer';
    window.dispatchEvent(new CustomEvent('orchard:hover', { detail: { id: hovered === null ? null : views[hovered].id } }));
    requestRender();
  };

  const reportStation = (): void => {
    const station = nearestStation(cam.t, walk);
    if (station === lastStation) return;
    const first = lastStation === null;
    lastStation = station;
    const kind = stationKind(station, walk);
    const projectIndex = walk.projectAt[station];
    document.body.dataset.station = String(station);
    document.body.dataset.walk = kind;
    if (reducedMotion && !first) {
      canvas.classList.remove(FADE_CLASS);
      void canvas.offsetWidth;
      canvas.classList.add(FADE_CLASS);
    }
    lastDetail = { station, kind, id: projectIndex === null ? null : projects[projectIndex].entry.id };
    window.dispatchEvent(new CustomEvent<StationDetail>('orchard:station', { detail: lastDetail }));
  };

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const target = currentTarget();
    cam = reducedMotion || snapNext ? { t: target, target } : stepCamera({ t: cam.t, target }, dt);
    swayAmplitude = reducedMotion ? 0 : stepSway(swayAmplitude, now - lastInput > IDLE_MS, dt);
    const sway = swayAmplitude * Math.sin((now / 1000) * 0.15);
    const k = 1 - Math.exp(-dt * LEAN_RATE);
    lean = { yaw: lean.yaw + (leanTarget.yaw - lean.yaw) * k, pitch: lean.pitch + (leanTarget.pitch - lean.pitch) * k };

    const pose = stationPose(cam.t, layout.stations, { aspect: camera.aspect, reducedMotion });
    const wanted = directionOf(pose.position, pose.lookAt);
    heading = reducedMotion || snapNext || heading === null ? wanted : limitTurn(heading, wanted, MAX_TURN_PER_SEC * dt);
    snapNext = false;
    const look = leanDirection(heading, lean.yaw + sway * SWAY_YAW, lean.pitch);
    camera.position.set(...pose.position);
    camera.lookAt(pose.position[0] + look[0], pose.position[1] + look[1], pose.position[2] + look[2]);
    reportStation();

    const near = nearestStation(cam.t, walk);
    tryUpgrade(walk.projectAt[near]);
    tryUpgrade(walk.projectAt[Math.min(walk.stationCount - 1, near + 1)]);

    const visible = new Set<number>();
    const atClearing = cam.t > walk.stationCount - 1.5;
    views.forEach((_, i) => {
      if (atClearing || Math.abs(walk.stationOf[i] - cam.t) < VISIBLE_RANGE) visible.add(i);
    });
    const key = [...visible].join(',');
    if (key !== visibleKey) {
      visibleKey = key;
      counted = visible.size ? [...visible] : views.map((_, i) => i);
      applyDensity();
    }
    if (!reducedMotion) frameCallbacks.forEach((cb) => cb(now / 1000, dt, visible));

    if (isPhone) for (const v of views) v.branches.visible = v.group.position.distanceTo(camera.position) < PHONE_BRANCH_LOD;
    beforeRenderCallbacks.forEach((cb) => cb(camera));
    updateTags(canvasHost.clientWidth, canvasHost.clientHeight);
    renderer.render(scene, camera);
    frameCount += 1;
    if (frameCount % DRAW_CALL_SAMPLE_FRAMES === 1) document.body.dataset.drawCalls = String(renderer.info.render.calls);
    if (!reducedMotion && quality.tick(now)) applyDensity();
  }

  const resize = (): void => {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    ctx.uScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y * 0.5;
    requestRender();
  };
  new ResizeObserver(resize).observe(canvasHost);
  resize();

  let pageVisible = !document.hidden;
  let trackVisible = true;
  const updateLoop = (): void => renderer.setAnimationLoop(pageVisible && trackVisible && !reducedMotion ? frame : null);
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    updateLoop();
  });
  new IntersectionObserver(([entry]) => {
    trackVisible = entry.isIntersecting;
    updateLoop();
  }).observe(track);

  const markInput = (): void => {
    lastInput = performance.now();
    if (reducedMotion) requestRender();
  };
  window.addEventListener('scroll', markInput, { passive: true });

  let dragX: number | null = null;
  let dragged = false;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    dragged = false;
  });
  window.addEventListener('pointerup', () => {
    dragX = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    markInput();
    const rect = canvas.getBoundingClientRect();
    if (finePointer && !reducedMotion) {
      leanTarget = pointerLean(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * 2 - 1);
    }
    if (dragX !== null && e.buttons) {
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 3) dragged = true;
      window.scrollBy(0, -dx * 2);
      dragX = e.clientX;
      return;
    }
    setHovered(indexOfId(hitTest(e.clientX - rect.left, e.clientY - rect.top, candidates(rect.width, rect.height))));
  });
  canvas.addEventListener('pointerleave', () => {
    leanTarget = { yaw: 0, pitch: 0 };
    setHovered(null);
  });
  canvas.addEventListener('click', (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const handler of clickHandlers) if (handler(x, y)) return;
    const id = hitTest(x, y, candidates(rect.width, rect.height));
    if (id) window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id } }));
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const rect = track.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
    const current = nearestStation(cam.t, walk);
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? current + 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? current - 1
          : e.key === 'Home' ? 0
            : e.key === 'End' ? walk.stationCount - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    markInput();
    gotoStation(next);
  });

  window.addEventListener('orchard:jump', (e) => {
    markInput();
    const station = walk.stationOf[(e as CustomEvent<{ index: number }>).detail.index];
    if (station > 0) gotoStation(station);
  });
  window.addEventListener('orchard:goto', (e) => {
    const { station, instant } = (e as CustomEvent<{ station: number; instant?: boolean }>).detail;
    markInput();
    gotoStation(station, instant === true);
  });
  window.addEventListener('orchard:focus', (e) => {
    const { id, instant } = (e as CustomEvent<{ id: string; instant?: boolean }>).detail;
    const index = indexOfId(id);
    if (index === null || index < 0) return;
    tryUpgrade(index);
    gotoStation(walk.stationOf[index], instant === true);
  });
  window.addEventListener('orchard:highlight', (e) => {
    const index = indexOfId((e as CustomEvent<{ id: string | null }>).detail.id);
    if (listLit !== null && listLit !== hovered) setHighlight(views[listLit], false);
    listLit = index !== null && index >= 0 ? index : null;
    if (listLit !== null) setHighlight(views[listLit], true);
    requestRender();
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer.setAnimationLoop(null);
    tags.forEach((t) => (t.hidden = true));
    onState('unavailable');
  });

  onState(reducedMotion ? 'frozen' : 'running');
  updateLoop();
  requestRender();

  return {
    overview,
    views,
    scene,
    ctx,
    renderer,
    camera,
    canvasHost,
    layout,
    walk,
    isPhone,
    reducedMotion,
    requestRender,
    cameraT: () => cam.t,
    density: () => quality.density(),
    screenOf,
    gotoStation,
    currentStation: () => lastDetail,
    loadAllDetails,
    onFrame: (cb) => frameCallbacks.push(cb),
    onBeforeRender: (cb) => beforeRenderCallbacks.push(cb),
    onViewReplaced: (cb) => replacedCallbacks.push(cb),
    addClickHandler: (fn) => clickHandlers.push(fn),
  };
}
```

The old `body[data-orchard-out-of-view]` attribute is gone. The page now ends at the orchard, so nothing scrolls past it. Task 6 removes the CSS rule that used it.

- [ ] **Step 8: Update the callers**

In `src/orchard/extras.ts`, inside `attachAtmosphere`, change the before-render hook. The sky keeps its old x-only follow until Task 4.

```ts
  handle.onBeforeRender((camera) => {
    view.follow(camera.position.x);
    if (handle.density() !== density) {
      density = handle.density();
      view.setDensity(density);
    }
  });
```

In `attachAnomaly`, pass the tree's station instead of its project index:

```ts
    if (!anomalyHit({ x, y }, projected, handle.walk.stationOf[index], handle.cameraT())) return false;
```

In `src/orchard/main.ts`, make `startOrchard` return its final state. Replace the function with:

```ts
export async function startOrchard(): Promise<OrchardState> {
  const body = document.body;
  const canvasHost = document.getElementById('canvas-host');
  const track = document.getElementById('orchard-track');
  const tagHost = document.getElementById('tags');
  if (!canvasHost || !track || !tagHost || !hasWebGL()) {
    body.dataset.orchard = 'unavailable';
    return 'unavailable';
  }
  try {
    const res = await fetch('/data/overview.json');
    if (!res.ok) throw new Error(`overview.json answered ${res.status}`);
    const overview = (await res.json()) as Overview;
    const { createOrchard } = await import('./scene');
    const { attachLife } = await import('./life');
    let state: OrchardState = 'running';
    const handle = await createOrchard({
      canvasHost,
      track,
      tagHost,
      overview,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onState: (s) => {
        state = s;
        body.dataset.orchard = s;
      },
    });
    const openPanel = document.querySelector('dialog.panel[open]');
    const initialId = openPanel?.id.replace(/^panel-/, '');
    if (initialId) window.dispatchEvent(new CustomEvent('orchard:focus', { detail: { id: initialId, instant: true } }));
    attachLife(handle);
    const { attachExtras } = await import('./extras');
    attachExtras(handle, { now: () => new Date() });
    return state;
  } catch (err) {
    console.error('orchard failed to start; showing the plain list', err);
    body.dataset.orchard = 'unavailable';
    return 'unavailable';
  }
}
```

Add `import type { OrchardState } from './scene';` at the top of `main.ts`.

In `src/layouts/OrchardLayout.astro`, change the last line of the closing script from `void startOrchard();` to:

```ts
      startOrchard().catch((err: unknown) => console.error('orchurate: the orchard did not start', err));
```

Delete `src/orchard/layout.ts` and `tests/unit/orchard/layout.test.ts`:

```bash
git rm src/orchard/layout.ts tests/unit/orchard/layout.test.ts
```

Append the reduced-motion station fade to `src/styles/global.css`:

```css
.canvas-host canvas.station-fade { animation: station-dip 0.45s ease-out; }
@keyframes station-dip { from { opacity: 0.15; } to { opacity: 1; } }
```

- [ ] **Step 9: Type-check and run all unit tests**

Run: `npx astro check && npm test`
Expected: 0 errors. All unit tests pass (`layout.test.ts` is gone, and the spiral, walk, camera, tags and capture-mode tests pass).

- [ ] **Step 10: Write the browser tests for the walk**

```ts
// tests/e2e/walk.spec.ts
import { expect, test } from '@playwright/test';

async function waitForOrchard(page: import('@playwright/test').Page, state: 'running' | 'frozen' = 'running'): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', state, { timeout: 30_000 });
}

test('the walk starts at the opening', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'opening');
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

test('arrow keys step between stations and Home and End jump to the ends', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
  await page.keyboard.press('End');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
  await page.keyboard.press('Home');
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'opening', { timeout: 10_000 });
});

test('a station event announces the nearest tree', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  const seen = page.evaluate(
    () => new Promise<string | null>((resolve) => window.addEventListener('orchard:station', (e) => resolve((e as CustomEvent<{ id: string | null }>).detail.id), { once: true })),
  );

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  expect(await seen).toBe('compound-engineering-plugin');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('stays within the draw-call budget at a tree and in the clearing', async ({ page }) => {
    // #given
    await waitForOrchard(page);
    const callsAt = async (station: number): Promise<number> => {
      await page.evaluate((s) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } })), station);
      await page.waitForTimeout(1500);
      return Number(await page.locator('body').getAttribute('data-draw-calls'));
    };

    // #when
    const atTree = await callsAt(1);
    const atClearing = await callsAt(99);

    // #then
    expect(atTree).toBeLessThanOrEqual(40);
    expect(atClearing).toBeLessThanOrEqual(40);
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('moves between stations without animating', async ({ page }) => {
    // #given
    await waitForOrchard(page, 'frozen');

    // #when
    await page.keyboard.press('ArrowRight');

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  });
});
```

In `tests/e2e/review-fixes.spec.ts`, change the touch test so it first walks to kept's station. The opening no longer centers a tree.

```ts
  test('tapping a tree opens its panel', async ({ page }) => {
    // #given
    await waitForOrchard(page);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:focus', { detail: { id: 'kept', instant: true } })));
    await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
    await page.waitForTimeout(500);
    const box = (await page.locator('#canvas-host canvas').boundingBox())!;

    // #when
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.4);

    // #then
    await expect(page.locator('#panel-kept')).toBeVisible();
  });
```

In the same file, delete the `describe` block that checks `.orchard-corner` hiding with `data-orchard-out-of-view`. The corner and that attribute no longer exist; the dock replaces them in Task 6.

- [ ] **Step 11: Build and run the browser tests**

Run: `npm run build && npm run test:e2e`
Expected: all pass, except the two configured-only guestbook tests, which skip if the config has no discussion. Every new walk test passes.

Measured while writing this plan: about 24 draw calls at a tree station and 33 in the clearing on an iPhone-size viewport. Without the phone branch LOD the clearing reaches 40. If the test reports more than 40, report the number rather than raising the limit.

- [ ] **Step 12: Visual check**

Run `npm run build`, then `node .superpowers/sdd/<plan-workspace>/shot.mjs http://localhost:4321/ /tmp/opening.png`. Then take a second shot after pressing `End`. If the workspace has no `shot.mjs`, write a five-line Playwright script that does the same. Look at both PNGs:
- the opening shows the first tree right of center
- the clearing shows the whole spiral from above

Describe both in the report.

- [ ] **Step 13: Commit**

```bash
git add -A src/orchard src/layouts/OrchardLayout.astro src/styles/global.css tests/unit/orchard tests/e2e/walk.spec.ts tests/e2e/review-fixes.spec.ts
git commit -m "feat(orchard): walk the spiral by station, with keys, station events and a ground disc"
```

---

### Task 4: The sky wraps the horizon

**Files:**
- Modify: `src/orchard/atmosphere-view.ts` (replace the whole file), `src/orchard/extras.ts` (`attachAtmosphere`)
- Test: `tests/unit/orchard/atmosphere-ring.test.ts` (create), `tests/e2e/atmosphere.spec.ts` (unchanged; it must still pass)

**Interfaces:**
- Consumes: `OrchardHandle.layout.outerRadius` and `OrchardHandle.onBeforeRender((camera) => …)` from Task 3.
- Produces:
  - `createAtmosphereView(scene, ctx, isPhone, forestRadius: number): AtmosphereView`
  - `AtmosphereView.follow(cameraX: number, cameraZ: number): void`
  - exported pure helpers: `FOREST_SPACING = 11`, `forestTreeCount(radius: number): number`, `ringPoint(radius: number, angle: number): { x: number; z: number }`, `AURORA_SPAN_DEG = 200`, `FOREST_MARGIN = 70`

- [ ] **Step 1: Write the failing test**

```ts
// tests/unit/orchard/atmosphere-ring.test.ts
import { describe, expect, it } from 'vitest';
import { FOREST_SPACING, forestTreeCount, ringPoint } from '../../../src/orchard/atmosphere-view';

describe('the horizon ring', () => {
  it('fills the whole circle at the forest spacing', () => {
    // #when
    const count = forestTreeCount(113);

    // #then
    expect(count).toBe(Math.round((2 * Math.PI * 113) / FOREST_SPACING));
  });

  it('never drops below a sparse ring for a tiny orchard', () => {
    // #then
    expect(forestTreeCount(1)).toBe(24);
  });

  it('places angle 0 due north (-z)', () => {
    // #when
    const p = ringPoint(100, 0);

    // #then
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-100);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/unit/orchard/atmosphere-ring.test.ts`
Expected: FAIL with `forestTreeCount is not a function` (or a missing export).

- [ ] **Step 3: Replace `src/orchard/atmosphere-view.ts`**

```ts
// src/orchard/atmosphere-view.ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Atmosphere } from './atmosphere';
import { createDiscMaterial, createGlyphMaterial } from './materials';
import { mixColor, SEASON_STYLE } from './seasons';
import type { ViewContext } from './tree-view';

export interface AtmosphereView {
  apply(atm: Atmosphere): void;
  follow(cameraX: number, cameraZ: number): void;
  animate(nowSec: number): void;
  setDensity(density: number): void;
}

interface Layer {
  group: THREE.Group;
  factor: number;
}

export const FOREST_SPACING = 11;
export const FOREST_MARGIN = 70;
export const AURORA_SPAN_DEG = 200;
const MIN_FOREST_TREES = 24;
const STAR_GLYPHS = ['+', '*', '·', ':', "'"];
const AURORA_GLYPHS = ['0', '1', '|', ':', '.'];
const STAR_RADIUS = 180;
const MOON_DISTANCE = 170;
const MOON_RADIUS = 6;
const MOON_POINTS = 400;
const AURORA_RADIUS = 150;
const AURORA_COLUMNS = 140;
const FOREST_COLOR = 0x5fb7d6;
const FOG_INSET = 15;
const FOG_HEIGHT = 36;
const FAR = 1000;
const SKY_FOLLOW = 0.02;
const WORLD_FIXED = 1;

export function forestTreeCount(radius: number): number {
  return Math.max(MIN_FOREST_TREES, Math.round((2 * Math.PI * radius) / FOREST_SPACING));
}

export function ringPoint(radius: number, angle: number): { x: number; z: number } {
  return { x: Math.sin(angle) * radius, z: -Math.cos(angle) * radius };
}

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

export function createAtmosphereView(scene: THREE.Scene, ctx: ViewContext, isPhone: boolean, forestRadius: number): AtmosphereView {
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
  for (let i = 0; i < (isPhone ? 700 : 1800); i++) {
    const theta = rng() * Math.PI * 2;
    const y = 0.08 + rng() * 0.92;
    const r = Math.sqrt(1 - y * y);
    const p = [Math.cos(theta) * r * STAR_RADIUS, y * STAR_RADIUS * 0.6 + 4, Math.sin(theta) * r * STAR_RADIUS];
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
  addLayer(SKY_FOLLOW).add(starPoints, makePoints(glyphs.pos, { aGlyph: glyphs.glyph, aAlpha: glyphs.alpha, aBoost: glyphs.boost }, starGlyphs));

  const moonHolder = new THREE.Group();
  addLayer(SKY_FOLLOW).add(moonHolder);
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
  addLayer(SKY_FOLLOW).add(auroraDrift);
  const auroraMaterials = [farGlyphMaterial(ctx, 0x7df9ff, 3.0), farGlyphMaterial(ctx, 0xff8fcb, 3.0)];
  const span = (AURORA_SPAN_DEG * Math.PI) / 180;
  auroraMaterials.forEach((material, band) => {
    const pos: number[] = [];
    const glyph: number[] = [];
    const alpha: number[] = [];
    for (let i = 0; i < AURORA_COLUMNS; i++) {
      const angle = -span / 2 + (i / (AURORA_COLUMNS - 1)) * span;
      const at = ringPoint(AURORA_RADIUS + band * 6, angle);
      const baseY = (band ? 55 : 40) + Math.sin(i * 0.22 + band) * 8;
      const length = 6 + Math.round(3 * Math.sin(i * 0.4 + band * 2));
      for (let j = 0; j < length; j++) {
        pos.push(at.x, baseY - j * 2.2, at.z);
        glyph.push(ctx.atlas.indexOf(AURORA_GLYPHS[Math.floor(rng() * AURORA_GLYPHS.length)]));
        alpha.push(1 - j / length);
      }
    }
    auroraDrift.add(makePoints(pos, { aGlyph: glyph, aAlpha: alpha, aBoost: Array(glyph.length).fill(0) }, material));
  });

  const forestMaterial = createDiscMaterial({ color: FOREST_COLOR, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  const forestPositions: number[][] = [];
  const forestSizes: number[] = [];
  const perTree = isPhone ? 60 : 150;
  const trees = forestTreeCount(forestRadius);
  for (let k = 0; k < trees; k++) {
    const at = ringPoint(forestRadius + rng() * 30, (k / trees) * Math.PI * 2 + (rng() - 0.5) * 0.04);
    const h = 6 + rng() * 8;
    let accepted = 0;
    while (accepted < perTree) {
      if (accepted < perTree * 0.12) {
        forestPositions.push([at.x, rng() * h * 0.45, at.z]);
      } else {
        const u = rng() * 2 - 1;
        const v = rng() * 2 - 1;
        const w = rng() * 2 - 1;
        if (u * u + v * v + w * w > 1) continue;
        forestPositions.push([at.x + u * h * 0.3, h * 0.65 + v * h * 0.35, at.z + w * h * 0.3]);
      }
      forestSizes.push(0.6 + rng() * 0.6);
      accepted++;
    }
  }
  for (let i = forestPositions.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [forestPositions[i], forestPositions[j]] = [forestPositions[j], forestPositions[i]];
    [forestSizes[i], forestSizes[j]] = [forestSizes[j], forestSizes[i]];
  }
  const forestPoints = makePoints(forestPositions.flat(), { aSize: forestSizes }, forestMaterial);
  addLayer(WORLD_FIXED).add(forestPoints);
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
    side: THREE.DoubleSide,
  });
  const fogRadius = Math.max(20, forestRadius - FOG_INSET);
  const fog = new THREE.Mesh(new THREE.CylinderGeometry(fogRadius, fogRadius, FOG_HEIGHT, 72, 1, true), fogMaterial);
  fog.position.set(0, FOG_HEIGHT / 2 - 8, 0);
  addLayer(WORLD_FIXED).add(fog);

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
        material.uniforms.uAlpha.value = atm.auroraAlpha * 2.0;
      });
      const style = SEASON_STYLE[atm.season];
      forestMaterial.uniforms.uColor.value.set(mixColor(FOREST_COLOR, style.tint, style.mix));
      forestMaterial.uniforms.uAlpha.value = 0.7 * atm.forestBrightness;
      fogMaterial.uniforms.uColor.value.set(atm.fogColor);
      fogMaterial.uniforms.uDensity.value = atm.fogDensity * 1.5;
      moonHolder.visible = atm.moon.visible;
      if (atm.moon.visible) {
        const az = (atm.moon.azimuthDeg * Math.PI) / 180;
        const el = (atm.moon.elevationDeg * Math.PI) / 180;
        moonHolder.position.set(Math.sin(az) * MOON_DISTANCE, Math.sin(el) * MOON_DISTANCE * 0.6 + 8, -Math.cos(az) * MOON_DISTANCE);
        moonHolder.lookAt(0, moonHolder.position.y, 0);
        if (Math.abs(atm.moon.phase - moonShown) > 0.005) buildMoon(atm.moon.phase, atm.moon.illumination);
      }
    },
    follow(cameraX: number, cameraZ: number): void {
      for (const layer of layers) layer.group.position.set(cameraX * (1 - layer.factor), 0, cameraZ * (1 - layer.factor));
    },
    animate(nowSec: number): void {
      starDots.uniforms.uTime.value = nowSec;
      auroraDrift.rotation.y = Math.sin(nowSec * 0.05) * 0.04;
    },
    setDensity(density: number): void {
      for (const { points, count } of thinnable) points.geometry.setDrawRange(0, Math.max(1, Math.floor(count * density)));
    },
  };
}
```

- [ ] **Step 4: Pass the ring radius and follow both axes**

In `src/orchard/extras.ts`, `attachAtmosphere`:

```ts
import { createAtmosphereView, FOREST_MARGIN } from './atmosphere-view';
```

```ts
  const view = createAtmosphereView(handle.scene, handle.ctx, handle.isPhone, handle.layout.outerRadius + FOREST_MARGIN);
```

```ts
  handle.onBeforeRender((camera) => {
    view.follow(camera.position.x, camera.position.z);
    if (handle.density() !== density) {
      density = handle.density();
      view.setDensity(density);
    }
  });
```

- [ ] **Step 5: Run the tests and build**

Run: `npx vitest run tests/unit/orchard/atmosphere-ring.test.ts && npx astro check && npm run build && npx playwright test tests/e2e/atmosphere.spec.ts tests/e2e/walk.spec.ts`
Expected: all pass. The phone draw-call test still reports ≤ 40.

- [ ] **Step 6: Visual check**

Screenshot the page on a laptop viewport (1440×900) at the opening, at station 3, and at the clearing. Use `orchard:goto` with `instant: true` and wait 2.5 s before each shot. Confirm and describe in the report:
- stars fill the sky in every direction
- the forest and fog read as a continuous ring on the horizon, with no cut-off strip
- the aurora shows as an arc to the north, when the season and sky phase show it at all

- [ ] **Step 7: Commit**

```bash
git add src/orchard/atmosphere-view.ts src/orchard/extras.ts tests/unit/orchard/atmosphere-ring.test.ts
git commit -m "feat(sky): wrap stars, forest, fog and aurora around the whole horizon"
```

---

### Task 5: Timeline, caption and moon helpers

**Files:**
- Create: `src/orchard/timeline.ts`, `src/ui/caption-layout.ts`
- Modify: `src/orchard/atmosphere.ts` (append `moonPhaseName`)
- Test: `tests/unit/orchard/timeline.test.ts`, `tests/unit/ui/caption-layout.test.ts`, `tests/unit/orchard/atmosphere.test.ts` (append)

**Interfaces:**
- Consumes: `OverviewProject` (types); `SafeInsets` from `src/orchard/tags.ts` (Task 3).
- Produces:
  - `timeline.ts`:
    - `FRESH_DAYS = 7`, `TODAY_MARKER = '· today ·'`
    - `MARKER_TEXT`: a string holding every character a ground marker uses (for the harvest charset)
    - `monthLabel(t: number): string`: UTC, for example `Jun 2026`
    - `interface GroundMarker { projectIndex: number; label: string }`
    - `markersFor(order: number[], projects: OverviewProject[]): GroundMarker[]`
    - `newestCommit(p: OverviewProject): number | null`
    - `lastTended(p: OverviewProject, now: Date): string`
    - `isFresh(p: OverviewProject, now: Date): boolean`
  - `caption-layout.ts`:
    - `interface CaptionContent { id: string; name: string; kind: string; tagline: string; url: string | null; repo: string | null; tended: string; vault: boolean }`
    - `captionFor(p: OverviewProject, now: Date): CaptionContent`
    - `CAPTION_GAP = 48`
    - `interface Placement { x: number; y: number; side: 'left' | 'right' }`
    - `placeCaption(anchor: { x: number; y: number; r: number }, card: { w: number; h: number }, viewport: { w: number; h: number }, insets: SafeInsets): Placement`: the card clears the canopy radius `r` by `CAPTION_GAP`
    - `interface Leader { x: number; y: number; length: number; angle: number }`
    - `leaderLine(anchor: { x: number; y: number; r: number }, placement: Placement, card: { w: number; h: number }): Leader`: starts at the canopy edge on the card's side
  - `atmosphere.ts`: `moonPhaseName(phase: number): string`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/orchard/timeline.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, Zone } from '../../../src/lib/types';
import { isFresh, lastTended, MARKER_TEXT, markersFor, monthLabel, TODAY_MARKER } from '../../../src/orchard/timeline';

const DAY = 86_400;
const NOW = new Date('2026-12-14T12:00:00Z');
const nowSec = NOW.getTime() / 1000;
const commit = (t: number): CommitRecord => ({ t, m: 'm', a: 1, d: 0, f: [] });
const project = (id: string, zone: Zone, planted: number | null, commitTimes: number[] = []): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: planted === null ? null : { t: planted, m: 'init' },
  commits: commitTimes.map(commit),
});

describe('monthLabel', () => {
  it('names the UTC month and year', () => {
    // #then
    expect(monthLabel(Date.UTC(2026, 5, 2) / 1000)).toBe('Jun 2026');
  });
});

describe('markersFor', () => {
  it('marks a tree only when its planting month differs from the previous tree', () => {
    // #given
    const projects = [
      project('a', 'grove', Date.UTC(2026, 1, 26) / 1000),
      project('b', 'grove', Date.UTC(2026, 5, 2) / 1000),
      project('c', 'grove', Date.UTC(2026, 5, 8) / 1000),
      project('d', 'grove', null),
    ];

    // #when
    const markers = markersFor([0, 1, 2, 3], projects);

    // #then
    expect(markers).toEqual([{ projectIndex: 0, label: '· Feb 2026 ·' }, { projectIndex: 1, label: '· Jun 2026 ·' }]);
  });

  it('leaves the seed vault out of the timeline', () => {
    // #when
    const markers = markersFor([0], [project('v', 'vault', Date.UTC(2025, 9, 9) / 1000)]);

    // #then
    expect(markers).toEqual([]);
  });

  it('lists every character the markers draw', () => {
    // #given
    const text = ['· Sep 2025 ·', TODAY_MARKER].join('');

    // #then
    for (const c of Array.from(text)) expect(MARKER_TEXT).toContain(c);
  });
});

describe('lastTended', () => {
  it('reads today, yesterday, days, weeks, months and years', () => {
    // #given
    const at = (daysAgo: number) => lastTended(project('p', 'grove', 1, [nowSec - daysAgo * DAY]), NOW);

    // #then
    expect([at(0.2), at(1.2), at(5), at(20), at(70), at(800)]).toEqual([
      'today', 'yesterday', '5 days ago', '2 weeks ago', '2 months ago', '2 years ago',
    ]);
  });

  it('says germinating when there are no commits', () => {
    // #then
    expect(lastTended(project('p', 'grove', null), NOW)).toBe('germinating');
  });

  it('uses the newest commit whatever the order', () => {
    // #then
    expect(lastTended(project('p', 'grove', 1, [nowSec - 40 * DAY, nowSec - 2 * DAY]), NOW)).toBe('2 days ago');
  });
});

describe('isFresh', () => {
  it('is fresh within seven days of a commit', () => {
    // #then
    expect(isFresh(project('p', 'grove', 1, [nowSec - 6 * DAY]), NOW)).toBe(true);
    expect(isFresh(project('p', 'grove', 1, [nowSec - 8 * DAY]), NOW)).toBe(false);
    expect(isFresh(project('p', 'grove', null), NOW)).toBe(false);
  });
});
```

```ts
// tests/unit/ui/caption-layout.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { CAPTION_GAP, captionFor, leaderLine, placeCaption } from '../../../src/ui/caption-layout';

const insets = { top: 64, right: 16, bottom: 80, left: 16 };
const card = { w: 300, h: 140 };
const viewport = { w: 1440, h: 900 };

describe('placeCaption', () => {
  it('sits right of the canopy when it fits', () => {
    // #when
    const p = placeCaption({ x: 700, y: 400, r: 60 }, card, viewport, insets);

    // #then
    expect(p).toEqual({ x: 700 + 60 + CAPTION_GAP, y: 330, side: 'right' });
  });

  it('flips left near the right edge', () => {
    // #when
    const p = placeCaption({ x: 1250, y: 400, r: 60 }, card, viewport, insets);

    // #then
    expect(p.side).toBe('left');
    expect(p.x).toBe(1250 - 60 - CAPTION_GAP - card.w);
  });

  it('stays inside the safe area vertically', () => {
    // #when
    const high = placeCaption({ x: 700, y: 10, r: 0 }, card, viewport, insets);
    const low = placeCaption({ x: 700, y: 890, r: 0 }, card, viewport, insets);

    // #then
    expect(high.y).toBe(64);
    expect(low.y).toBe(900 - 80 - 140);
  });
});

describe('leaderLine', () => {
  it('runs from the canopy edge to the near edge of the card', () => {
    // #given
    const anchor = { x: 700, y: 400, r: 60 };
    const placement = placeCaption(anchor, card, viewport, insets);

    // #when
    const line = leaderLine(anchor, placement, card);

    // #then
    expect(line.x).toBe(760);
    expect(line.y).toBe(400);
    expect(line.length).toBeCloseTo(CAPTION_GAP);
    expect(line.angle).toBeCloseTo(0);
  });
});

describe('captionFor', () => {
  it('carries the links, the vault flag and the tended phrase', () => {
    // #given
    const p: OverviewProject = {
      ...seedlingOverview({ id: 'kept', name: 'kept', tagline: 'A calm new tab.', kind: 'extension', zone: 'grove', links: [], url: 'https://kept.orchurate.com', repo: 'momentmaker/kept' }),
    };

    // #when
    const c = captionFor(p, new Date('2026-12-14T00:00:00Z'));

    // #then
    expect(c).toEqual({
      id: 'kept', name: 'kept', kind: 'extension', tagline: 'A calm new tab.', url: 'https://kept.orchurate.com',
      repo: 'https://github.com/momentmaker/kept', tended: 'germinating', vault: false,
    });
  });
});
```

Append to `tests/unit/orchard/atmosphere.test.ts`. Add `moonPhaseName` to its import from `../../../src/orchard/atmosphere`.

```ts
describe('moonPhaseName', () => {
  it('names the eight phases and wraps at a full cycle', () => {
    // #then
    expect([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 0.99].map(moonPhaseName)).toEqual([
      'new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent', 'new moon',
    ]);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/timeline.test.ts tests/unit/ui/caption-layout.test.ts tests/unit/orchard/atmosphere.test.ts`
Expected: FAIL with missing modules and the missing `moonPhaseName` export.

- [ ] **Step 3: Implement the helpers**

```ts
// src/orchard/timeline.ts
import type { OverviewProject } from '../lib/types';

export const FRESH_DAYS = 7;
export const TODAY_MARKER = '· today ·';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86_400;
export const MARKER_TEXT = `${MONTHS.join('')}0123456789·${TODAY_MARKER}`;

export interface GroundMarker {
  projectIndex: number;
  label: string;
}

export function monthLabel(t: number): string {
  const d = new Date(t * 1000);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function markersFor(order: number[], projects: OverviewProject[]): GroundMarker[] {
  const markers: GroundMarker[] = [];
  let previous: string | null = null;
  for (const projectIndex of order) {
    const p = projects[projectIndex];
    if (p.entry.zone === 'vault' || p.firstCommit === null) continue;
    const label = monthLabel(p.firstCommit.t);
    if (label !== previous) markers.push({ projectIndex, label: `· ${label} ·` });
    previous = label;
  }
  return markers;
}

export function newestCommit(p: OverviewProject): number | null {
  return p.commits.reduce<number | null>((newest, c) => (newest === null || c.t > newest ? c.t : newest), null);
}

export function lastTended(p: OverviewProject, now: Date): string {
  const t = newestCommit(p);
  if (t === null) return 'germinating';
  const days = Math.max(0, Math.floor((now.getTime() / 1000 - t) / DAY));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  const months = Math.floor(days / 30);
  return months < 24 ? `${months} months ago` : `${Math.floor(days / 365)} years ago`;
}

export function isFresh(p: OverviewProject, now: Date): boolean {
  const t = newestCommit(p);
  return t !== null && now.getTime() / 1000 - t <= FRESH_DAYS * DAY;
}
```

```ts
// src/ui/caption-layout.ts
import type { OverviewProject } from '../lib/types';
import type { SafeInsets } from '../orchard/tags';
import { lastTended } from '../orchard/timeline';

export interface CaptionContent {
  id: string;
  name: string;
  kind: string;
  tagline: string;
  url: string | null;
  repo: string | null;
  tended: string;
  vault: boolean;
}

export interface Placement {
  x: number;
  y: number;
  side: 'left' | 'right';
}

export interface Leader {
  x: number;
  y: number;
  length: number;
  angle: number;
}

export const CAPTION_GAP = 48;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function captionFor(p: OverviewProject, now: Date): CaptionContent {
  return {
    id: p.entry.id,
    name: p.entry.name,
    kind: p.entry.kind,
    tagline: p.entry.tagline,
    url: p.entry.url ?? null,
    repo: p.entry.repo ? `https://github.com/${p.entry.repo}` : null,
    tended: lastTended(p, now),
    vault: p.entry.zone === 'vault',
  };
}

export function placeCaption(
  anchor: { x: number; y: number; r: number },
  card: { w: number; h: number },
  viewport: { w: number; h: number },
  insets: SafeInsets,
): Placement {
  const rightX = anchor.x + anchor.r + CAPTION_GAP;
  const leftX = anchor.x - anchor.r - CAPTION_GAP - card.w;
  const fitsRight = rightX + card.w <= viewport.w - insets.right;
  const side: Placement['side'] = fitsRight || leftX < insets.left ? 'right' : 'left';
  return {
    x: clamp(side === 'right' ? rightX : leftX, insets.left, viewport.w - insets.right - card.w),
    y: clamp(anchor.y - card.h / 2, insets.top, viewport.h - insets.bottom - card.h),
    side,
  };
}

export function leaderLine(anchor: { x: number; y: number; r: number }, placement: Placement, card: { w: number; h: number }): Leader {
  const startX = placement.side === 'right' ? anchor.x + anchor.r : anchor.x - anchor.r;
  const endX = placement.side === 'right' ? placement.x : placement.x + card.w;
  const endY = clamp(anchor.y, placement.y + 12, placement.y + card.h - 12);
  return { x: startX, y: anchor.y, length: Math.hypot(endX - startX, endY - anchor.y), angle: Math.atan2(endY - anchor.y, endX - startX) };
}
```

Append to `src/orchard/atmosphere.ts`:

```ts
const PHASE_NAMES = [
  'new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent',
];

export function moonPhaseName(phase: number): string {
  const wrapped = ((phase % 1) + 1) % 1;
  return PHASE_NAMES[Math.round(wrapped * 8) % 8];
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/timeline.test.ts tests/unit/ui/caption-layout.test.ts tests/unit/orchard/atmosphere.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/orchard/timeline.ts src/ui/caption-layout.ts src/orchard/atmosphere.ts tests/unit/orchard/timeline.test.ts tests/unit/ui/caption-layout.test.ts tests/unit/orchard/atmosphere.test.ts
git commit -m "feat(orchard): timeline phrases, caption placement and moon phase names"
```

---

### Task 6: The page becomes the orchard

**Files:**
- Modify: `src/layouts/OrchardLayout.astro` (header, index, new caption, clearing card, dock, trail, announcer), `src/styles/global.css`, `src/ui/panels.ts`, `src/ui/keys.ts`
- Create: `src/ui/index-list.ts`
- Test:
  - unit: `tests/unit/styles/contrast.test.ts` (create)
  - browser: `tests/e2e/chrome.spec.ts` (create)
  - browser tests to adjust: `tests/e2e/panels.spec.ts`, `tests/e2e/guestbook.spec.ts`, `tests/e2e/anomaly.spec.ts`, `tests/e2e/review-fixes.spec.ts`

**Interfaces:**
- Consumes:
  - from Task 3: the `orchard:station` event, `body[data-walk]` and `body[data-station]`
  - from Task 1: `walkOrder` (used at build time in the layout)
- Produces, as DOM ids the later tasks fill in:
  - the caption: `#caption`, `#caption-name`, `#caption-kind`, `#caption-tagline`, `#caption-visit`, `#caption-soon`, `#caption-gh`, `#caption-more`, `#caption-tended`, `#caption-leader`
  - the clearing card: `#clearing-card`, `#clearing-actions`
  - the dock: `#dock`, `#dock-projects`
  - the trail: `#trail`, made of `button[data-station]` (one per tree in walk order, plus the clearing)
  - the announcer `#walk-announcer`, and `#sky-facts`
- Produces (other):
  - the project-list buttons now carry `data-go="<id>"`, not `data-open`
  - `initIndexList(doc?: Document, win?: Window): void`
  - `panels.ts`: a `data-go` click travels (`orchard:focus`) while the orchard runs, and opens the panel otherwise; the list toggle code moves to `index-list.ts`
  - `keys.ts`: digit keys focus `button[data-go]`

- [ ] **Step 1: Write the failing contrast test**

```ts
// tests/unit/styles/contrast.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');
const variable = (name: string): string => {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match) throw new Error(`--${name} not found in global.css`);
  return match[1];
};
const channel = (hex: string, i: number): number => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const PANEL_OVER_BACKGROUND = '#060d17';

describe('chrome text contrast', () => {
  for (const name of ['ink', 'dim', 'cyan', 'amber']) {
    it(`--${name} meets WCAG AA on the panel`, () => {
      // #when
      const ratio = contrast(variable(name), PANEL_OVER_BACKGROUND);

      // #then
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run tests/unit/styles/contrast.test.ts`
Expected: FAIL on `--dim` (4.43, below 4.5).

- [ ] **Step 3: Write the failing browser tests**

```ts
// tests/e2e/chrome.spec.ts
import { expect, test, type Page } from '@playwright/test';

async function waitForOrchard(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('the opening shows the title, the facts and the walk hint', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('.wordmark')).toBeVisible();
  await expect(page.locator('.lede')).toBeVisible();
  await expect(page.locator('.walk-hint')).toHaveText('scroll to walk in ↓');
  await expect(page.locator('#sky-facts')).toContainText('the sky tonight:');
});

test('walking in shrinks the title and hides the lede', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
  await expect(page.locator('.lede')).toBeHidden();
  await expect(page.locator('.walk-hint')).toBeHidden();
});

test('the plain list and footer step aside while the orchard runs', async ({ page }) => {
  // #when
  await waitForOrchard(page);

  // #then
  await expect(page.locator('#projects')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();
});

test('the project index collapses to a pill once the walk begins and a name travels to its tree', async ({ page }) => {
  // #given
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitForOrchard(page);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.list-toggle')).toHaveText('Projects · 8 ▾');
  await expect(page.locator('#project-list-items')).toBeHidden();

  // #when
  await page.locator('.list-toggle').click();
  await page.locator('button[data-go="pancakemaker"]').click();

  // #then
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 10_000 });
});

test('the clearing card holds what the footer used to say', async ({ page }) => {
  // #given
  await waitForOrchard(page);

  // #when
  await page.keyboard.press('End');

  // #then
  const card = page.locator('#clearing-card');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card.getByRole('heading', { name: 'The clearing' })).toBeVisible();
  await expect(card).toContainText('Grown by momentmaker · source · MIT');
  await expect(card.getByRole('button', { name: '↑ Back to the first tree' })).toBeVisible();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
  test.describe(`on a ${viewport.width}×${viewport.height} phone`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('one dock holds the controls and opens the project sheet', async ({ page }) => {
      // #given
      await waitForOrchard(page);
      const dock = page.locator('#dock');

      // #when
      await page.locator('#dock-projects').click();

      // #then
      await expect(dock).toBeInViewport();
      await expect(page.locator('#project-list-items')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    });

    test('the dock and header leave most of the scene clear', async ({ page }) => {
      // #given
      await waitForOrchard(page);

      // #when
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('body')).toHaveAttribute('data-walk', 'tree');
      await page.waitForTimeout(600);
      const dock = (await page.locator('#dock').boundingBox())!;
      const header = (await page.locator('.site-header').boundingBox())!;

      // #then
      expect(dock.height + header.height).toBeLessThan(viewport.height * 0.4);
    });
  });
}
```

Adjust the existing specs. Replace `tests/e2e/panels.spec.ts` with:

```ts
// tests/e2e/panels.spec.ts
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parseProjects } from '../../harvest/projects';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

const projects = parseProjects(readFileSync('projects.yaml', 'utf8'));
const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
const stationOf = (id: string): number => walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];

test('a shared #id link opens that panel; Esc closes it and clears the hash', async ({ page }) => {
  // #when
  await page.goto('/#kept');

  // #then
  const panel = page.locator('#panel-kept');
  await expect(panel).toBeVisible();
  await expect(panel.locator('a.visit')).toHaveAttribute('href', projects.find((p) => p.id === 'kept')!.url!);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('an unknown hash opens nothing', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/#nope');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.goto('/#%3Cscript%3E');

  // #then
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a seedling panel says Coming soon instead of linking', async ({ page }) => {
  // #when
  await page.goto('/#ehlo');

  // #then
  await expect(page.locator('#panel-ehlo .soon')).toHaveText('Coming soon');
  await expect(page.locator('#panel-ehlo a.visit')).toHaveCount(0);
});

test('number keys focus a project and travel to its tree', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

  // #when
  await page.keyboard.press('3');

  // #then
  await expect(page.locator('button[data-go]').nth(2)).toBeFocused();
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf(projects[2].id)), { timeout: 10_000 });
});

test.describe('without WebGL', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
  });

  test('a project name opens its panel with Visit first', async ({ page }) => {
    // #given
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'unavailable');

    // #when
    await page.locator('button[data-go="pancakemaker"]').click();

    // #then
    const panel = page.locator('#panel-pancakemaker');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.panel-links > *').first()).toHaveText('Visit site ↗');
  });
});
```

- In `tests/e2e/guestbook.spec.ts`, the configured tests click `#dock [data-plant]` instead of `#guestbook [data-plant]`.
- In `tests/e2e/anomaly.spec.ts`, replace the first two tests:

```ts
test('the unlocks stay hidden until the Anomaly is found', async ({ page }) => {
  // #when
  await page.goto('/');

  // #then
  await expect(page.locator('#clearing-card a[href="/anomaly/"]')).toBeHidden();
});

test.describe('after finding the Anomaly', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('orchurate.anomaly', '2026-12-13T00:00:00.000Z'));
  });

  test('the lore link and golden wallpaper are unlocked', async ({ page }) => {
    // #given
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });

    // #when
    await page.keyboard.press('End');
    await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
    await page.locator('#capture-button').click();

    // #then
    await expect(page.locator('#clearing-card a[href="/anomaly/"]')).toBeVisible();
    await expect(page.locator('[data-capture="golden"]')).toBeVisible();
  });
});
```

- [ ] **Step 4: Run them to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/chrome.spec.ts`
Expected: FAIL. There is no `.walk-hint`, `#dock`, `#clearing-card` or `data-go` yet.

- [ ] **Step 5: Rewrite the body of `src/layouts/OrchardLayout.astro`**

Add these frontmatter lines after `const guestbookUrl = …`:

```ts
import { walkOrder } from '../orchard/spiral';
```

```ts
const order = walkOrder(projects);
const vaultCount = projects.filter((p) => p.entry.zone === 'vault').length;
const facts = `${projects.length} projects${vaultCount ? ` · ${vaultCount} seed vault` : ''}`;
const seedCount = overview.guestbook.length;
```

Replace everything from `<a class="skip" …>` up to, but not including, `<main>` with:

```astro
    <header class="site-header" id="site-header">
      <h1 class="wordmark"><img class="mark" src="/logo.svg" alt="" width="30" height="30" />orchurate</h1>
      <p class="lede">Open source, grown in public. Every tree is made of its project's own code.</p>
      <p class="facts">{facts}<span id="sky-facts"></span></p>
      <a class="skip" href="#project-list">Skip the orchard</a>
    </header>
    <p class="walk-hint" aria-hidden="true">scroll to walk in ↓</p>

    <nav class="project-list" id="project-list" aria-label="Projects">
      <button class="list-toggle" type="button" aria-expanded="true" aria-controls="project-list-items">Projects · {projects.length} ▾</button>
      <ol id="project-list-items">
        {
          projects.map((p, i) => (
            <li data-project={p.entry.id}>
              <button type="button" class="open-panel" data-go={p.entry.id}>
                <span class="num" aria-hidden="true">{i < 9 ? i + 1 : ''}</span>
                {p.entry.name}
              </button>
              <span class="kind">{p.entry.kind}</span>
              {p.entry.url ? <a class="visit" href={p.entry.url}>Visit ↗</a> : <span class="soon">Coming soon</span>}
              {p.entry.repo && <a class="gh" href={github(p.entry.repo)}>GitHub</a>}
            </li>
          ))
        }
      </ol>
    </nav>

    <div class="caption-leader" id="caption-leader" hidden></div>
    <aside class="caption" id="caption" aria-label="Nearest tree" hidden>
      <p class="caption-head"><span class="caption-name" id="caption-name"></span><span class="caption-kind" id="caption-kind"></span></p>
      <p class="caption-tagline" id="caption-tagline"></p>
      <p class="caption-links">
        <a class="visit" id="caption-visit" href="/">Visit site ↗</a>
        <span class="soon" id="caption-soon" hidden>Coming soon</span>
        <a class="gh" id="caption-gh" href="/">GitHub</a>
        <button type="button" class="more" id="caption-more" data-open="">More ›</button>
      </p>
      <p class="caption-tended" id="caption-tended"></p>
    </aside>

    <section class="clearing-card" id="clearing-card" aria-labelledby="clearing-heading">
      <h2 id="clearing-heading">The clearing</h2>
      <p>{WHAT_IS}</p>
      <p class="clearing-actions" id="clearing-actions">
        {guestbookOn && <button type="button" class="corner-button plant" data-plant>Plant a seed</button>}
        {guestbookOn && seedCount > 0 && <span class="seed-count">{seedCount} {seedCount === 1 ? 'seed' : 'seeds'} in the bed below</span>}
      </p>
      <p class="credits">
        Grown by <a href="https://github.com/momentmaker">momentmaker</a> · <a href="https://github.com/momentmaker/orchurate">source</a> · MIT
      </p>
      <p><a href="/anomaly/" data-anomaly-unlock hidden>✦ The Anomaly</a></p>
      <button type="button" class="back" data-station="1">↑ Back to the first tree</button>
    </section>

    <nav class="dock" id="dock" aria-label="Orchard controls">
      <button type="button" class="corner-button dock-projects" id="dock-projects" aria-expanded="false" aria-controls="project-list">Projects</button>
      {guestbookOn && <button type="button" class="corner-button dock-plant" data-plant>Plant a seed</button>}
      <div class="capture">
        <button type="button" id="capture-button" class="corner-button" aria-expanded="false" aria-controls="capture-menu">Capture</button>
        <div id="capture-menu" class="capture-menu" hidden>
          <button type="button" data-capture="screen">This screen</button>
          <button type="button" data-capture="desktop5k">Desktop 5K</button>
          <button type="button" data-capture="phone">Phone</button>
          <button type="button" data-capture="text">Plain text</button>
          <button type="button" data-capture="golden" data-anomaly-unlock hidden>Golden ✦</button>
          <p class="capture-status" id="capture-status" aria-live="polite"></p>
        </div>
      </div>
      <button type="button" id="sound-toggle" class="corner-button" aria-pressed="false">Sound off</button>
    </nav>

    <nav class="trail" id="trail" aria-label="Walk">
      {order.map((projectIndex, w) => (
        <button type="button" data-station={w + 1} aria-label={projects[projectIndex].entry.name}><span aria-hidden="true"></span></button>
      ))}
      <button type="button" data-station={order.length + 1} aria-label="The clearing">⌂</button>
    </nav>
    <p class="sr-only" id="walk-announcer" aria-live="polite"></p>
```

Inside `<main>`, delete the whole `<div class="orchard-corner" …>…</div>` block. The dock replaces it.

In the closing `<script>`, add `import { initIndexList } from '../ui/index-list';` and call `initIndexList();` right after `initPanels();`.

- [ ] **Step 6: Add the index list module**

```ts
// src/ui/index-list.ts
const PHONE_QUERY = '(max-width: 720px)';

export function initIndexList(doc: Document = document, win: Window = window): void {
  const nav = doc.getElementById('project-list');
  const toggle = nav?.querySelector<HTMLButtonElement>('.list-toggle');
  const dockButton = doc.getElementById('dock-projects');
  if (!nav || !toggle) return;
  const phone = (): boolean => win.matchMedia(PHONE_QUERY).matches;
  const atOpening = (): boolean => doc.body.dataset.walk === 'opening';
  let pinned = false;

  const setCollapsed = (collapsed: boolean): void => {
    nav.toggleAttribute('data-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  const setSheet = (open: boolean): void => {
    if (open) nav.dataset.sheet = 'open';
    else delete nav.dataset.sheet;
    dockButton?.setAttribute('aria-expanded', String(open));
  };
  const relax = (): void => {
    pinned = false;
    setSheet(false);
    if (!atOpening()) setCollapsed(true);
  };

  toggle.addEventListener('click', () => {
    pinned = !pinned;
    setCollapsed(!pinned && !atOpening());
  });
  nav.addEventListener('mouseenter', () => {
    if (!phone()) setCollapsed(false);
  });
  nav.addEventListener('mouseleave', () => {
    if (!phone() && !pinned && !atOpening()) setCollapsed(true);
  });
  dockButton?.addEventListener('click', () => setSheet(nav.dataset.sheet !== 'open'));
  nav.querySelectorAll<HTMLButtonElement>('button[data-go]').forEach((button) => button.addEventListener('click', relax));
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') relax();
  });
  doc.addEventListener('click', (e) => {
    const target = e.target as Node | null;
    if (!target || nav.contains(target) || dockButton?.contains(target)) return;
    if (nav.dataset.sheet === 'open' || pinned) relax();
  });
  win.addEventListener('orchard:station', (e) => {
    const { kind } = (e as CustomEvent<{ kind: string }>).detail;
    if (!pinned) setCollapsed(kind !== 'opening');
  });
}
```

- [ ] **Step 7: Travel from the list in `src/ui/panels.ts` and `src/ui/keys.ts`**

In `src/ui/panels.ts`, delete the block that starts at `const toggle = doc.querySelector<HTMLButtonElement>('.list-toggle');` and ends after its closing `}`. Then add, after the `button[data-open]` binding:

```ts
  doc.querySelectorAll<HTMLButtonElement>('button[data-go]').forEach((button) =>
    button.addEventListener('click', () => {
      const id = button.dataset.go ?? '';
      const state = doc.body.dataset.orchard;
      if (state === 'running' || state === 'frozen') emit(win, 'orchard:focus', { id });
      else open(id);
    }),
  );
```

In `src/ui/keys.ts`, change the selector `'button[data-open]'` to `'button[data-go]'`.

- [ ] **Step 8: Style the chrome in `src/styles/global.css`**

Change `--dim: #5b7d8f;` to `--dim: #6b8fa3;`.

Delete these exact lines. Each one is a complete line in today's file.

```text
.skip {
  position: fixed; z-index: 25; top: 7.5rem; left: 1.5rem; padding: 0.2rem 0; color: var(--dim); font-size: 0.72rem;
  text-decoration: none; border-bottom: 1px dotted var(--dim);
}
.skip:hover, .skip:focus { color: var(--amber); border-color: var(--amber); }
body:not([data-orchard='running']):not([data-orchard='frozen']) .skip { position: absolute; }
body[data-orchard='running'] .site-header,
body[data-orchard='frozen'] .site-header { position: fixed; top: 0; left: 0; }
  .project-list { top: auto; right: 0.5rem; bottom: 0.5rem; left: 0.5rem; width: auto; max-height: 45vh; }
.orchard-corner { position: fixed; z-index: 22; left: 1.5rem; bottom: 1.2rem; display: flex; gap: 0.6rem; align-items: flex-end; font-size: 0.75rem; }
body:not([data-orchard='running']):not([data-orchard='frozen']) .orchard-corner { display: none; }
@media (max-width: 720px) { .orchard-corner { bottom: auto; top: 9rem; } .capture-menu { bottom: auto; top: calc(100% + 0.4rem); } body[data-orchard-out-of-view] .orchard-corner { display: none; } }
```

The last line is a whole one-line `@media` block: delete the entire line. All three of its rules are obsolete. In particular, the capture menu now opens upward from the dock on phones too. Keep the `.plain-list { padding-top: 5rem; }` line and its `@media` wrapper.

Then append:

```css
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.skip { color: var(--dim); font-size: 0.72rem; text-decoration: none; border-bottom: 1px dotted var(--dim); pointer-events: auto; }
.skip:hover, .skip:focus { color: var(--amber); border-color: var(--amber); }
.facts, .walk-hint { display: none; }

body[data-orchard='running'] .site-header,
body[data-orchard='frozen'] .site-header { position: fixed; top: 0; left: 0; transition: top 0.4s ease, left 0.4s ease; }
body[data-orchard='running'] .wordmark,
body[data-orchard='frozen'] .wordmark { font-size: 1rem; transition: font-size 0.4s ease; }
body[data-orchard='running']:not([data-walk='opening']) .lede,
body[data-orchard='frozen']:not([data-walk='opening']) .lede,
body[data-orchard='running']:not([data-walk='opening']) .skip,
body[data-orchard='frozen']:not([data-walk='opening']) .skip { display: none; }
body[data-walk='opening'] .site-header { top: 20vh; left: 7vw; }
body[data-walk='opening'] .wordmark { font-size: clamp(1.8rem, 5vw, 3.6rem); }
body[data-walk='opening'] .lede { max-width: 40ch; color: var(--ink); font-size: clamp(0.85rem, 1.4vw, 1.05rem); line-height: 1.6; }
body[data-walk='opening'] .facts { display: block; margin: 1rem 0 0.8rem; color: var(--dim); font-size: 0.75rem; }
#sky-facts:not(:empty)::before { content: ' · '; }
body[data-walk='opening'] .walk-hint {
  display: block; position: fixed; z-index: 10; left: 50%; bottom: 5.5rem; margin: 0; transform: translateX(-50%);
  color: var(--dim); font-size: 0.7rem; letter-spacing: 0.25em; pointer-events: none;
}

.list-toggle { display: none; }
body[data-orchard='running'] .list-toggle,
body[data-orchard='frozen'] .list-toggle { display: block; }
.project-list[data-collapsed] { width: auto; }
.project-list[data-collapsed] #project-list-items { display: none; }

.dock, .trail, .caption, .caption-leader, .clearing-card { display: none; }
body[data-orchard='running'] .dock,
body[data-orchard='frozen'] .dock { position: fixed; z-index: 22; left: 1.5rem; bottom: 1.2rem; display: flex; gap: 0.6rem; align-items: flex-end; font-size: 0.75rem; }
.dock-projects { display: none; }

body[data-orchard='running'] .trail,
body[data-orchard='frozen'] .trail {
  position: fixed; z-index: 21; left: 50%; bottom: 1.6rem; display: flex; gap: 0.45rem; align-items: center; transform: translateX(-50%);
}
.trail button { all: unset; display: grid; place-items: center; width: 18px; height: 18px; cursor: pointer; color: var(--dim); font-size: 0.7rem; }
.trail button span { width: 7px; height: 7px; border-radius: 50%; background: #2a4656; }
.trail button.passed span { background: var(--dim); }
.trail button.on span { background: var(--cyan); box-shadow: 0 0 8px var(--cyan); }
.trail button.on { color: var(--cyan); }
.trail button:focus-visible { outline: 1px solid var(--amber); outline-offset: 2px; border-radius: 50%; }

.caption:not([hidden]) {
  position: fixed; z-index: 21; top: 0; left: 0; display: block; width: 19rem; margin: 0; padding: 0.7rem 0.85rem;
  border: 1px solid var(--line); border-radius: 7px; background: var(--panel); backdrop-filter: blur(6px); font-size: 0.78rem;
  transition: opacity 0.25s ease; will-change: transform;
}
.caption p { margin: 0; }
.caption-head { display: flex; justify-content: space-between; gap: 0.6rem; }
.caption-name { color: var(--cyan); font-weight: 700; }
.caption-kind, .caption-tended { color: var(--dim); font-size: 0.7rem; }
.caption-tagline { margin: 0.35rem 0 0.55rem !important; line-height: 1.45; }
.caption-links { display: flex; flex-wrap: wrap; gap: 0.9rem; align-items: center; }
.caption-tended { margin-top: 0.45rem !important; }
.caption .more { all: unset; cursor: pointer; color: var(--dim); }
.caption .more:hover, .caption .more:focus-visible { color: var(--amber); }
.caption-leader:not([hidden]) {
  position: fixed; z-index: 20; top: 0; left: 0; display: block; height: 0; border-top: 1px dashed rgba(125, 249, 255, 0.5);
  transform-origin: 0 0; pointer-events: none;
}

body[data-walk='clearing'] .clearing-card {
  position: fixed; z-index: 21; left: 1.5rem; bottom: 4.6rem; display: block; max-width: 28rem; padding: 1rem 1.2rem;
  border: 1px solid var(--line); border-radius: 8px; background: var(--panel); backdrop-filter: blur(6px); font-size: 0.8rem; line-height: 1.55;
}
.clearing-card h2 { margin: 0 0 0.4rem; color: var(--dim); font-size: 0.7rem; font-weight: 400; letter-spacing: 0.25em; text-transform: uppercase; }
.clearing-card p { margin: 0 0 0.7rem; }
.clearing-actions { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; }
.clearing-actions .plant { border-color: var(--amber); color: var(--amber); }
.seed-count, .credits { color: var(--dim); }
.clearing-card .back { all: unset; cursor: pointer; color: var(--cyan); }
.clearing-card .back:focus-visible { outline: 1px solid var(--amber); }
body[data-walk='clearing'] .tag { font-size: 0.62rem; }

body[data-orchard='running'] .plain-list, body[data-orchard='frozen'] .plain-list,
body[data-orchard='running'] .site-footer, body[data-orchard='frozen'] .site-footer { display: none; }

@media (max-width: 720px) {
  body[data-walk='opening'] .site-header { top: 12vh; }
  body[data-orchard='running'] .project-list:not([data-sheet='open']),
  body[data-orchard='frozen'] .project-list:not([data-sheet='open']) { display: none; }
  body[data-orchard='running'] .project-list, body[data-orchard='frozen'] .project-list {
    top: auto; right: 0.5rem; bottom: 4.2rem; left: 0.5rem; width: auto; max-height: 55vh;
  }
  body[data-orchard='running'] .list-toggle, body[data-orchard='frozen'] .list-toggle { display: none; }
  .project-list[data-collapsed] #project-list-items { display: block; }
  body[data-orchard='running'] .dock, body[data-orchard='frozen'] .dock {
    right: 0.5rem; bottom: 0.5rem; left: 0.5rem; justify-content: space-around; align-items: center; padding: 0.35rem;
    border: 1px solid var(--line); border-radius: 8px; background: var(--panel);
  }
  .dock .corner-button { border-color: transparent; background: transparent; }
  .dock-projects { display: inline-block; }
  .dock-plant { display: none; }
  body[data-orchard='running'] .trail, body[data-orchard='frozen'] .trail { top: 1rem; right: 0.8rem; bottom: auto; left: auto; transform: none; }
  .trail button { width: 12px; }
  .caption:not([hidden]) { top: auto; right: 0.5rem; bottom: 4.2rem; left: 0.5rem; width: auto; transform: none !important; }
  .caption-leader:not([hidden]) { display: none; }
  body[data-walk='clearing'] .clearing-card { right: 0.5rem; bottom: 4.2rem; left: 0.5rem; max-width: none; max-height: 50vh; overflow: auto; }
  body[data-walk='opening'] .walk-hint { bottom: 4.6rem; }
}
@media (max-width: 720px) and (max-height: 480px) {
  body[data-walk='opening'] .site-header { top: 3vh; }
  body[data-walk='opening'] .wordmark { font-size: 1.4rem; }
  body[data-walk='opening'] .lede { font-size: 0.72rem; }
  .caption:not([hidden]), body[data-walk='clearing'] .clearing-card { max-height: 38vh; overflow: auto; }
}
```

- [ ] **Step 9: Fill the moon phase in the facts line**

In `src/orchard/extras.ts`, `attachAtmosphere`, extend `update()`. Also import `moonPhaseName` from `./atmosphere`.

```ts
  const update = (): void => {
    const atm = atmosphereFor(now());
    view.apply(atm);
    document.body.dataset.sky = atm.phase;
    const facts = document.getElementById('sky-facts');
    if (facts) facts.textContent = `the sky tonight: ${moonPhaseName(atm.moon.phase)}`;
    handle.requestRender();
  };
```

- [ ] **Step 10: Run the unit and browser tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/chrome.spec.ts tests/e2e/panels.spec.ts tests/e2e/guestbook.spec.ts tests/e2e/anomaly.spec.ts tests/e2e/no-js.spec.ts tests/e2e/fallback.spec.ts tests/e2e/review-fixes.spec.ts`
Expected: all pass. `no-js.spec.ts` and `fallback.spec.ts` pass unchanged, because the plain list shows whenever the orchard isn't running.

- [ ] **Step 11: Visual check**

Take screenshots at 1440×900, 390×844 and 568×320: the opening, station 3, and the clearing. Look at each:
- the opening title sits over open sky
- nothing overlaps the dock
- on phones, the dock is a single bar and nothing else is pinned over the trees

Describe each shot in the report. The caption and trail are hidden until Task 7.

- [ ] **Step 12: Commit**

```bash
git add src/layouts/OrchardLayout.astro src/styles/global.css src/ui/index-list.ts src/ui/panels.ts src/ui/keys.ts src/orchard/extras.ts tests/unit/styles/contrast.test.ts tests/e2e
git commit -m "feat(chrome): opening title, collapsible index, dock and clearing card; the plain list steps aside"
```

---

### Task 7: Caption card, trail and announcer

**Files:**
- Create: `src/ui/caption.ts`, `src/ui/trail.ts`
- Modify: `src/orchard/extras.ts` (`attachExtras`)
- Test: `tests/e2e/caption.spec.ts` (create)

**Interfaces:**
- Consumes:
  - from Task 3: the `orchard:station` event (`StationDetail`), `handle.currentStation()`, `handle.screenOf`, `handle.onBeforeRender`, `handle.walk` and `handle.overview`
  - from Task 5: `captionFor`, `placeCaption`, `leaderLine` and `CAPTION_GAP`
  - from Task 6: the DOM ids
- Produces:
  - `initCaption(handle: OrchardHandle, now: () => Date, doc?: Document): void`
  - `initTrail(handle: OrchardHandle, doc?: Document): void`: dots toggle `.on` and `.passed`, a click dispatches `orchard:goto`, the clearing card's `.back[data-station]` travels too, and the announcer reads each tree's name once per station

- [ ] **Step 1: Write the failing browser tests**

```ts
// tests/e2e/caption.spec.ts
import { expect, test, type Page } from '@playwright/test';

async function walkTo(page: Page, station: number): Promise<void> {
  await page.evaluate((s) => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: s, instant: true } })), station);
  await expect(page.locator('body')).toHaveAttribute('data-station', String(station), { timeout: 10_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
});

test('the opening shows no caption', async ({ page }) => {
  // #then
  await expect(page.locator('#caption')).toBeHidden();
});

test('the nearest tree speaks: name, tagline, real links and last tended', async ({ page }) => {
  // #when
  await walkTo(page, 2);

  // #then
  const caption = page.locator('#caption');
  await expect(caption).toBeVisible();
  await expect(page.locator('#caption-name')).toHaveText('pancakemaker');
  await expect(page.locator('#caption-visit')).toHaveAttribute('href', /^https:\/\//);
  await expect(page.locator('#caption-gh')).toHaveAttribute('href', /^https:\/\/github\.com\//);
  await expect(page.locator('#caption-tended')).toContainText('last tended');
});

test('More opens the full panel for the captioned tree', async ({ page }) => {
  // #given
  await walkTo(page, 2);

  // #when
  await page.locator('#caption-more').click();

  // #then
  await expect(page.locator('#panel-pancakemaker')).toBeVisible();
});

test('the trail marks the current station and travels on click', async ({ page }) => {
  // #given
  await walkTo(page, 3);
  await expect(page.locator('#trail button[data-station="3"]')).toHaveClass(/on/);
  await expect(page.locator('#trail button[data-station="2"]')).toHaveClass(/passed/);

  // #when
  await page.locator('#trail button[data-station="5"]').click();

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '5', { timeout: 10_000 });
});

test('the announcer names the tree once per station', async ({ page }) => {
  // #when
  await walkTo(page, 2);

  // #then
  await expect(page.locator('#walk-announcer')).toHaveText('pancakemaker');
});

test('a fast flick across many trees does not flicker the caption', async ({ page }) => {
  // #given
  const changes = await page.evaluate(() => {
    const el = document.getElementById('caption-name')!;
    (window as unknown as { __captionChanges: number }).__captionChanges = 0;
    new MutationObserver(() => (window as unknown as { __captionChanges: number }).__captionChanges++).observe(el, { childList: true, characterData: true, subtree: true });
    return 0;
  });

  // #when
  await page.mouse.wheel(0, 6000);
  await page.waitForTimeout(2500);

  // #then
  const seen = await page.evaluate(() => (window as unknown as { __captionChanges: number }).__captionChanges);
  const stations = Number(await page.locator('body').getAttribute('data-station'));
  expect(seen - changes).toBeLessThanOrEqual(stations + 1);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the caption docks above the dock bar and stays on screen', async ({ page }) => {
    // #when
    await walkTo(page, 2);

    // #then
    const caption = (await page.locator('#caption').boundingBox())!;
    const dock = (await page.locator('#dock').boundingBox())!;
    expect(caption.y + caption.height).toBeLessThanOrEqual(dock.y + 1);
    expect(caption.x).toBeGreaterThanOrEqual(0);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/caption.spec.ts`
Expected: FAIL. The caption never un-hides and the trail never lights.

- [ ] **Step 3: Implement the caption**

```ts
// src/ui/caption.ts
import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { tagInsets } from '../orchard/tags';
import { captionFor, leaderLine, placeCaption } from './caption-layout';

const PHONE_QUERY = '(max-width: 720px)';

function required<T extends HTMLElement>(doc: Document, id: string): T {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`caption markup is missing #${id}`);
  return el as T;
}

export function initCaption(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const card = required<HTMLElement>(doc, 'caption');
  const leader = required<HTMLElement>(doc, 'caption-leader');
  const name = required<HTMLElement>(doc, 'caption-name');
  const kind = required<HTMLElement>(doc, 'caption-kind');
  const tagline = required<HTMLElement>(doc, 'caption-tagline');
  const visit = required<HTMLAnchorElement>(doc, 'caption-visit');
  const soon = required<HTMLElement>(doc, 'caption-soon');
  const gh = required<HTMLAnchorElement>(doc, 'caption-gh');
  const more = required<HTMLButtonElement>(doc, 'caption-more');
  const tended = required<HTMLElement>(doc, 'caption-tended');
  const phone = (): boolean => window.matchMedia(PHONE_QUERY).matches;
  let current: number | null = null;

  const show = (projectIndex: number): void => {
    const c = captionFor(handle.overview.projects[projectIndex], now());
    name.textContent = c.name;
    kind.textContent = c.vault ? `${c.kind} · seed vault` : c.kind;
    tagline.textContent = c.tagline;
    visit.hidden = c.url === null;
    if (c.url) visit.href = c.url;
    soon.hidden = c.url !== null;
    gh.hidden = c.repo === null;
    if (c.repo) gh.href = c.repo;
    more.dataset.open = c.id;
    tended.textContent = c.tended === 'germinating' ? 'germinating' : `last tended ${c.tended}`;
    card.hidden = false;
  };

  const onStation = ({ station, kind: stationKind }: StationDetail): void => {
    const projectIndex = stationKind === 'tree' ? (handle.walk.projectAt[station] ?? null) : null;
    if (projectIndex === current) return;
    current = projectIndex;
    if (current === null) {
      card.hidden = true;
      leader.hidden = true;
      return;
    }
    show(current);
  };
  window.addEventListener('orchard:station', (e) => onStation((e as CustomEvent<StationDetail>).detail));
  onStation(handle.currentStation());

  handle.onBeforeRender(() => {
    if (current === null || card.hidden || phone()) {
      leader.hidden = true;
      return;
    }
    const anchor = handle.screenOf(current);
    if (!anchor.visible) {
      leader.hidden = true;
      return;
    }
    const rect = { w: card.offsetWidth, h: card.offsetHeight };
    const viewport = { w: window.innerWidth, h: window.innerHeight };
    const insets = { ...tagInsets(viewport.w), left: 16, right: 16 };
    const placement = placeCaption(anchor, rect, viewport, insets);
    card.style.transform = `translate(${Math.round(placement.x)}px, ${Math.round(placement.y)}px)`;
    const line = leaderLine(anchor, placement, rect);
    leader.hidden = false;
    leader.style.width = `${Math.round(line.length)}px`;
    leader.style.transform = `translate(${Math.round(line.x)}px, ${Math.round(line.y)}px) rotate(${line.angle}rad)`;
  });
}
```

- [ ] **Step 4: Implement the trail and announcer**

```ts
// src/ui/trail.ts
import type { OrchardHandle, StationDetail } from '../orchard/scene';

export function initTrail(handle: OrchardHandle, doc: Document = document): void {
  const dots = [...doc.querySelectorAll<HTMLButtonElement>('#trail button[data-station]')];
  const announcer = doc.getElementById('walk-announcer');
  const goto = (station: number): void => {
    window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station } }));
  };

  doc.querySelectorAll<HTMLButtonElement>('#trail button[data-station], .clearing-card .back[data-station]').forEach((button) =>
    button.addEventListener('click', () => goto(Number(button.dataset.station))),
  );

  const onStation = ({ station, kind, id }: StationDetail): void => {
    dots.forEach((dot) => {
      const s = Number(dot.dataset.station);
      dot.classList.toggle('on', s === station);
      dot.classList.toggle('passed', s < station);
      if (s === station) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (!announcer) return;
    const projectIndex = id === null ? -1 : handle.overview.projects.findIndex((p) => p.entry.id === id);
    announcer.textContent = kind === 'clearing' ? 'The clearing' : projectIndex >= 0 ? handle.overview.projects[projectIndex].entry.name : '';
  };
  window.addEventListener('orchard:station', (e) => onStation((e as CustomEvent<StationDetail>).detail));
  onStation(handle.currentStation());
}
```

- [ ] **Step 5: Wire both into `attachExtras`**

In `src/orchard/extras.ts`, import both and call them after `initCaptureMenu(…)`, inside the non-capture branch:

```ts
import { initCaption } from '../ui/caption';
import { initTrail } from '../ui/trail';
```

```ts
  initCaption(handle, options.now);
  initTrail(handle);
```

Both modules read `handle.currentStation()` once at startup, because the scene reports its first station before `attachExtras` runs.

- [ ] **Step 6: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/caption.spec.ts tests/e2e/chrome.spec.ts tests/e2e/walk.spec.ts`
Expected: all pass.

- [ ] **Step 7: Visual check**

Take screenshots at 1440×900 and 390×844 at station 2 and station 5. Confirm and describe:
- on the laptop, the caption sits beside its tree with a faint dashed leader line, and it never covers the index pill or the dock
- on the phone, the caption docks above the dock bar

- [ ] **Step 8: Commit**

```bash
git add src/ui/caption.ts src/ui/trail.ts src/orchard/extras.ts tests/e2e/caption.spec.ts
git commit -m "feat(chrome): the nearest tree's caption card, the walk trail and a polite announcer"
```

---

### Task 8: The URL follows the walk

**Files:**
- Create: `src/ui/url-follow.ts`
- Modify: `src/orchard/main.ts`, `src/ui/panels.ts`, `src/layouts/OrchardLayout.astro` (closing script), `src/orchard/extras.ts`
- Test: `tests/e2e/url.spec.ts` (create), `tests/e2e/panels.spec.ts` (modify two tests)

**Interfaces:**
- Consumes:
  - from Task 2: `hashForStation`, `stationForLocation` and `CLEARING_HASH`
  - from Task 3: the `orchard:station` event, `orchard:goto`, `handle.walk` and `startOrchard(): Promise<OrchardState>`
- Produces:
  - `URL_DEBOUNCE_MS = 400`
  - `initUrlFollow(handle: OrchardHandle, win?: Window, doc?: Document): void`
  - `initPanels()` now returns `{ open(id: string): void; openFromHash(): void }`. On load it opens only the `/p/<id>/` preset panel, and `openFromHash()` is called when the orchard can't run.
  - On load with the orchard running:
    - `/#<id>`, `/#clearing` and `/p/<id>/` start the walk at that station without animation
    - `/p/<id>/` also shows its panel
    - `/#<id>` shows no panel

- [ ] **Step 1: Write the failing browser tests**

```ts
// tests/e2e/url.spec.ts
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
const stationOf = (id: string): number => walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];
const firstId = overview.projects[walk.projectAt[1]!].entry.id;
const secondId = overview.projects[walk.projectAt[2]!].entry.id;

async function running(page: import('@playwright/test').Page): Promise<void> {
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
}

test('walking writes the current tree into the URL without adding history', async ({ page }) => {
  // #given
  await page.goto('/');
  await running(page);
  const before = await page.evaluate(() => history.length);

  // #when
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(new RegExp(`/#${firstId}$`), { timeout: 5_000 });
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page).toHaveURL(new RegExp(`/#${secondId}$`), { timeout: 5_000 });
  expect(await page.evaluate(() => history.length)).toBe(before);
});

test('the opening and the clearing write / and /#clearing', async ({ page }) => {
  // #given
  await page.goto('/');
  await running(page);

  // #when
  await page.keyboard.press('End');

  // #then
  await expect(page).toHaveURL(/\/#clearing$/, { timeout: 10_000 });
  await page.keyboard.press('Home');
  await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
});

test('a shared /#id lands at that tree with no panel', async ({ page }) => {
  // #when
  await page.goto('/#kept');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf('kept')), { timeout: 10_000 });
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#caption-name')).toHaveText('kept');
});

test('a shared /#clearing lands in the clearing', async ({ page }) => {
  // #when
  await page.goto('/#clearing');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
});

test('a project page lands at its tree with its panel open', async ({ page }) => {
  // #when
  await page.goto('/p/pilgrim-landing/');
  await running(page);

  // #then
  await expect(page.locator('#panel-pilgrim-landing')).toBeVisible();
  await expect(page.locator('body')).toHaveAttribute('data-station', String(stationOf('pilgrim-landing')), { timeout: 10_000 });
});

test('an unknown or junk hash lands at the opening without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // #when
  await page.goto('/#nope');
  await running(page);
  await page.goto('/#%E0%A4%A');
  await running(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
  expect(errors).toEqual([]);
});

test.describe('without WebGL', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
  });

  test('a shared /#id still opens that panel', async ({ page }) => {
    // #when
    await page.goto('/#kept');

    // #then
    await expect(page.locator('#panel-kept')).toBeVisible();
  });
});
```

In `tests/e2e/panels.spec.ts`, change two tests:
- In the "shared #id" test, navigate to `/p/kept/` instead of `/#kept`, and rename it to `'a project page opens that panel; Esc closes it'`.
- In the seedling test, navigate to `/p/ehlo/` instead of `/#ehlo`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/url.spec.ts`
Expected: FAIL. The URL never changes while walking, and `/#kept` still opens the panel.

- [ ] **Step 3: Implement URL following**

```ts
// src/ui/url-follow.ts
import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { hashForStation } from '../orchard/walk';

export const URL_DEBOUNCE_MS = 400;

export function initUrlFollow(handle: OrchardHandle, win: Window = window, doc: Document = document): void {
  const ids = handle.overview.projects.map((p) => p.entry.id);
  let timer: number | null = null;
  win.addEventListener('orchard:station', (e) => {
    const { station } = (e as CustomEvent<StationDetail>).detail;
    if (timer !== null) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      timer = null;
      if (doc.querySelector('dialog[open]')) return;
      const next = hashForStation(station, handle.walk, ids);
      if (win.location.pathname + win.location.hash !== next) win.history.replaceState(null, '', next);
    }, URL_DEBOUNCE_MS);
  });
}
```

In `src/orchard/extras.ts`, import it and call `initUrlFollow(handle);` next to `initTrail(handle);`.

- [ ] **Step 4: Land at the shared station on load**

In `src/orchard/main.ts`, replace these three lines:

```ts
    const openPanel = document.querySelector('dialog.panel[open]');
    const initialId = openPanel?.id.replace(/^panel-/, '');
    if (initialId) window.dispatchEvent(new CustomEvent('orchard:focus', { detail: { id: initialId, instant: true } }));
```

with the following, and add `import { stationForLocation } from './walk';`:

```ts
    const ids = overview.projects.map((p) => p.entry.id);
    const initial = stationForLocation(window.location.pathname, window.location.hash, handle.walk, ids);
    if (initial !== null) window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: initial, instant: true } }));
```

In `src/ui/panels.ts`:
- Change the return type to `{ open(id: string): void; openFromHash(): void }`.
- Replace the last three lines (from `const preset = …` to `return { open };`) with:

```ts
  const preset = doc.body.dataset.initialPanel;
  if (preset && ids.includes(preset)) open(preset);
  return {
    open,
    openFromHash(): void {
      const id = panelIdFromHash(win.location.hash, ids);
      if (id) open(id);
    },
  };
```

In the closing script of `src/layouts/OrchardLayout.astro`:
- change `initPanels();` to `const panels = initPanels();`
- replace the `startOrchard()…` line with:

```ts
      startOrchard()
        .then((state) => {
          if (state === 'unavailable') panels.openFromHash();
        })
        .catch((err: unknown) => console.error('orchurate: the orchard did not start', err));
```

- [ ] **Step 5: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/url.spec.ts tests/e2e/panels.spec.ts tests/e2e/review-fixes.spec.ts tests/e2e/caption.spec.ts`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/ui/url-follow.ts src/ui/panels.ts src/orchard/main.ts src/orchard/extras.ts src/layouts/OrchardLayout.astro tests/e2e/url.spec.ts tests/e2e/panels.spec.ts
git commit -m "feat(walk): the URL follows the walk and a shared URL lands at its station"
```

---

### Task 9: Month markers in the ground and fresh sap

**Files:**
- Create: `src/orchard/markers-view.ts`
- Modify:
  - `src/orchard/timeline.ts`: append `markerPositions`
  - `src/orchard/sap.ts`: append `sapDelay`
  - `src/orchard/sap-view.ts`: the `fresh` option
  - `src/orchard/life.ts`
  - `src/orchard/extras.ts`
  - `harvest/harvest.ts`: the marker charset
- Test: `tests/unit/orchard/timeline.test.ts` (append), `tests/unit/orchard/sap.test.ts` (append), `tests/unit/harvest/harvest.test.ts` (append)

**Interfaces:**
- Consumes:
  - from Task 5: `markersFor`, `TODAY_MARKER`, `MARKER_TEXT` and `isFresh`
  - from Task 1: `SpiralLayout`, `PATH_OFFSET` and `XZ`
- Produces:
  - `markerPositions(label: string, center: XZ, right: XZ, gap: number): XZ[]`: centers the label's characters on `center`, along `right`
  - `MARKER_GAP = 0.55`
  - `createMarkers(scene, ctx, layout: SpiralLayout, projects: OverviewProject[]): THREE.Points`: one draw call
  - `sapDelay(rng: () => number, fresh: boolean): number`: half the normal delay when the project is fresh
  - `createSapView(scene, ctx, opts?: { fresh?: Set<string> })`
  - the harvest charset now always includes every `MARKER_TEXT` character

- [ ] **Step 1: Write the failing tests**

Append to `tests/unit/orchard/timeline.test.ts`, and add `markerPositions` to its import:

```ts
describe('markerPositions', () => {
  it('centers the characters on the point, spaced along the right vector', () => {
    // #when
    const points = markerPositions('abc', { x: 10, z: 5 }, { x: 1, z: 0 }, 0.5);

    // #then
    expect(points).toEqual([{ x: 9.5, z: 5 }, { x: 10, z: 5 }, { x: 10.5, z: 5 }]);
  });
});
```

Append to `tests/unit/orchard/sap.test.ts`, and add `sapDelay` to its import:

```ts
describe('sapDelay', () => {
  it('pulses a freshly tended tree twice as often', () => {
    // #given
    const rng = () => 0.5;

    // #when
    const normal = sapDelay(rng, false);
    const fresh = sapDelay(rng, true);

    // #then
    expect(fresh).toBeCloseTo(normal / 2);
  });
});
```

Append to `tests/unit/harvest/harvest.test.ts`. Import `collectCharset` from `../../../harvest/harvest` and `MARKER_TEXT` from `../../../src/orchard/timeline` if the file does not already.

```ts
describe('collectCharset markers', () => {
  it('always carries the characters the month markers draw', () => {
    // #when
    const charset = collectCharset([], []);

    // #then
    for (const c of Array.from(MARKER_TEXT)) if (!/\s/.test(c)) expect(charset).toContain(c);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/timeline.test.ts tests/unit/orchard/sap.test.ts tests/unit/harvest/harvest.test.ts`
Expected: FAIL with the missing exports, and the charset lacks letters such as `J`.

- [ ] **Step 3: Implement**

Append to `src/orchard/timeline.ts`:

```ts
import type { XZ } from './spiral';

export function markerPositions(label: string, center: XZ, right: XZ, gap: number): XZ[] {
  const chars = Array.from(label);
  const start = -((chars.length - 1) * gap) / 2;
  return chars.map((_, i) => ({ x: center.x + right.x * (start + i * gap), z: center.z + right.z * (start + i * gap) }));
}
```

Put the `import type { XZ } from './spiral';` line at the top of the file with the other import.

Append to `src/orchard/sap.ts`:

```ts
export function sapDelay(rng: () => number, fresh: boolean): number {
  return nextDelaySeconds(rng) * (fresh ? 0.5 : 1);
}
```

In `src/orchard/sap-view.ts`:
- change the signature to `export function createSapView(scene: THREE.Scene, ctx: ViewContext, opts: { fresh?: Set<string> } = {}): SapView`
- add `const fresh = opts.fresh ?? new Set<string>();` at the top of the function
- in `ensure`, use `nextAt: now + 1 + rng() * (fresh.has(view.id) ? 2 : 4)`
- in `stepPulse`, replace `s.nextAt = now + nextDelaySeconds(s.rng);` with `s.nextAt = now + sapDelay(s.rng, fresh.has(view.id));`
- update the import from `./sap`: drop `nextDelaySeconds` and add `sapDelay`

In `src/orchard/life.ts`, pass the fresh set. Add `import { isFresh } from './timeline';`.

```ts
  const fresh = new Set(handle.overview.projects.filter((p) => isFresh(p, options.now())).map((p) => p.entry.id));
  const sap = createSapView(handle.scene, handle.ctx, { fresh });
```

```ts
// src/orchard/markers-view.ts
import * as THREE from 'three';
import type { OverviewProject } from '../lib/types';
import { createGlyphMaterial } from './materials';
import { PALETTE } from './seasons';
import { PATH_OFFSET, type SpiralLayout, type XZ } from './spiral';
import { markerPositions, markersFor, TODAY_MARKER } from './timeline';
import type { ViewContext } from './tree-view';

export const MARKER_GAP = 0.55;
const MARKER_HEIGHT = 0.25;
const TOWARD_CAMERA = 2.5;

export function createMarkers(scene: THREE.Scene, ctx: ViewContext, layout: SpiralLayout, projects: OverviewProject[]): THREE.Points {
  const positions: number[] = [];
  const glyphs: number[] = [];
  const place = (label: string, center: XZ, right: XZ): void => {
    const chars = Array.from(label);
    markerPositions(label, center, right, MARKER_GAP).forEach((p, i) => {
      if (/\s/.test(chars[i])) return;
      positions.push(p.x, MARKER_HEIGHT, p.z);
      glyphs.push(ctx.atlas.indexOf(chars[i]));
    });
  };
  for (const marker of markersFor(layout.order, projects)) {
    const tree = layout.positions[marker.projectIndex];
    const out = layout.outward[marker.projectIndex];
    const center = { x: tree.x + out.x * (PATH_OFFSET + TOWARD_CAMERA), z: tree.z + out.z * (PATH_OFFSET + TOWARD_CAMERA) };
    place(marker.label, center, { x: out.z, z: -out.x });
  }
  place(TODAY_MARKER, { x: 0, z: 0 }, { x: 1, z: 0 });

  const n = glyphs.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
  geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute(new Array<number>(n).fill(0), 1));
  geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Array<number>(n).fill(0.8), 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.amber, near: PALETTE.amber, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  material.uniforms.uSize.value = 0.42;
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return points;
}
```

In `src/orchard/extras.ts`, add `import { createMarkers } from './markers-view';`. In `attachExtras`, right after `attachAtmosphere(…)`, add:

```ts
  createMarkers(handle.scene, handle.ctx, handle.layout, handle.overview.projects);
```

In `harvest/harvest.ts`, add `import { MARKER_TEXT } from '../src/orchard/timeline';`. In `collectCharset`, add one line after `extraText.forEach(addText);`:

```ts
  addText(MARKER_TEXT);
```

- [ ] **Step 4: Run the tests and refresh the data**

Run: `npm test && npx astro check && GITHUB_TOKEN=$(gh auth token) npm run harvest && npm run build && npx playwright test tests/e2e/walk.spec.ts tests/e2e/life.spec.ts`
Expected: all pass. The harvest regenerates `public/data/overview.json`, so its charset includes the month letters. The phone draw-call test stays ≤ 40.

- [ ] **Step 5: Visual check**

Take screenshots at stations 2, 3 and 7 on a 1440×900 viewport. Confirm and describe:
- the amber month label (for example `· Feb 2026 ·`) lies on the ground in front of the tree, readable left to right
- a label appears only when the month changes

- [ ] **Step 6: Commit**

```bash
git add src/orchard/markers-view.ts src/orchard/timeline.ts src/orchard/sap.ts src/orchard/sap-view.ts src/orchard/life.ts src/orchard/extras.ts harvest/harvest.ts tests/unit
git commit -m "feat(walk): month markers in the ground and faster sap on freshly tended trees"
```

---

### Task 10: Stroll mode

**Files:**
- Create: `src/ui/stroll.ts`
- Modify:
  - `src/layouts/OrchardLayout.astro`: a Stroll button in the dock
  - `src/orchard/extras.ts`
  - `src/styles/global.css`
- Test: `tests/unit/ui/stroll.test.ts` (create), `tests/e2e/stroll.spec.ts` (create)

**Interfaces:**
- Consumes: from Task 3, `handle.gotoStation`, `handle.currentStation()`, `handle.walk`, `handle.renderer.domElement` and `handle.reducedMotion`.
- Produces:
  - `STROLL_DWELL_MS: Record<StationKind, number>` = `{ opening: 4000, tree: 6000, clearing: 12000 }`
  - `strollNext(station: number, stationCount: number): { station: number; loop: boolean }`
  - `initStroll(handle: OrchardHandle, doc?: Document, win?: Window): void`
  - the button `#stroll-toggle`, with `aria-pressed`

- [ ] **Step 1: Write the failing unit tests**

```ts
// tests/unit/ui/stroll.test.ts
import { describe, expect, it } from 'vitest';
import { STROLL_DWELL_MS, strollNext } from '../../../src/ui/stroll';

describe('strollNext', () => {
  it('walks to the next station', () => {
    // #then
    expect(strollNext(0, 5)).toEqual({ station: 1, loop: false });
    expect(strollNext(3, 5)).toEqual({ station: 4, loop: false });
  });

  it('loops from the clearing back to the opening', () => {
    // #then
    expect(strollNext(4, 5)).toEqual({ station: 0, loop: true });
  });
});

describe('STROLL_DWELL_MS', () => {
  it('lingers longest in the clearing', () => {
    // #then
    expect(STROLL_DWELL_MS).toEqual({ opening: 4000, tree: 6000, clearing: 12000 });
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/ui/stroll.test.ts`
Expected: FAIL with `Cannot find module '../../../src/ui/stroll'`.

- [ ] **Step 3: Write the failing browser tests**

```ts
// tests/e2e/stroll.spec.ts
import { expect, test, type Page } from '@playwright/test';

async function startStroll(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', /running|frozen/, { timeout: 30_000 });
  await page.locator('#stroll-toggle').click();
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'true');
}

test('Stroll walks on by itself', async ({ page }) => {
  // #when
  await startStroll(page);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });
});

test('a wheel turn hands control back', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 200);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a key press hands control back even while the Stroll button has focus', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('pressing another dock button stops it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.locator('#capture-button').click();

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('opening a panel stops it', async ({ page }) => {
  // #given
  await startStroll(page);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id: 'kept' } })));
  await page.waitForTimeout(6_500);

  // #then
  await expect(page.locator('#stroll-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('a hidden tab pauses it', async ({ page }) => {
  // #given
  await startStroll(page);

  // #when
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(5_500);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Stroll still walks, cutting between stations', async ({ page }) => {
    // #when
    await startStroll(page);

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 8_000 });
  });
});
```

- [ ] **Step 4: Implement Stroll**

```ts
// src/ui/stroll.ts
import type { OrchardHandle } from '../orchard/scene';
import type { StationKind } from '../orchard/walk';

export const STROLL_DWELL_MS: Record<StationKind, number> = { opening: 4000, tree: 6000, clearing: 12000 };
const FADE_CLASS = 'station-fade';

interface WakeLockLike {
  release(): Promise<void>;
}

export function strollNext(station: number, stationCount: number): { station: number; loop: boolean } {
  return station >= stationCount - 1 ? { station: 0, loop: true } : { station: station + 1, loop: false };
}

export function initStroll(handle: OrchardHandle, doc: Document = document, win: Window = window): void {
  const button = doc.getElementById('stroll-toggle');
  if (!button) return;
  const canvas = handle.renderer.domElement;
  let on = false;
  let timer: number | null = null;
  let lock: WakeLockLike | null = null;

  const clear = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
  };
  const releaseLock = (): void => {
    lock?.release().catch((err: unknown) => console.warn('orchurate: could not release the wake lock', err));
    lock = null;
  };
  const requestLock = (): void => {
    const wakeLock = (win.navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> } }).wakeLock;
    wakeLock
      ?.request('screen')
      .then((l) => {
        if (on) lock = l;
        else l.release().catch((err: unknown) => console.warn('orchurate: could not release the wake lock', err));
      })
      .catch((err: unknown) => console.warn('orchurate: Stroll runs without a wake lock', err));
  };
  const step = (): void => {
    timer = null;
    if (!on) return;
    if (doc.querySelector('dialog[open]')) {
      stop();
      return;
    }
    const next = strollNext(handle.currentStation().station, handle.walk.stationCount);
    if (next.loop) {
      canvas.classList.remove(FADE_CLASS);
      void canvas.offsetWidth;
      canvas.classList.add(FADE_CLASS);
    }
    handle.gotoStation(next.station, next.loop);
    schedule(next.station);
  };
  const schedule = (station: number): void => {
    clear();
    if (!on || doc.hidden) return;
    const kind: StationKind = station <= 0 ? 'opening' : station >= handle.walk.stationCount - 1 ? 'clearing' : 'tree';
    timer = win.setTimeout(step, STROLL_DWELL_MS[kind]);
  };
  const render = (): void => {
    button.setAttribute('aria-pressed', String(on));
    doc.body.toggleAttribute('data-strolling', on);
  };
  const start = (): void => {
    on = true;
    render();
    requestLock();
    schedule(handle.currentStation().station);
  };
  function stop(): void {
    on = false;
    clear();
    releaseLock();
    render();
  }

  button.addEventListener('click', () => (on ? stop() : start()));
  const interrupt = (e: Event): void => {
    if (!on) return;
    const onButton = button.contains(e.target as Node | null);
    const activating = e instanceof KeyboardEvent && (e.key === 'Enter' || e.key === ' ');
    if (onButton && (e.type !== 'keydown' || activating)) return;
    stop();
  };
  for (const name of ['wheel', 'touchstart', 'keydown', 'pointerdown']) doc.addEventListener(name, interrupt, { capture: true, passive: true });
  win.addEventListener('orchard:open', () => {
    if (on) stop();
  });
  doc.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (doc.hidden) clear();
    else schedule(handle.currentStation().station);
  });
  render();
}
```

In `src/layouts/OrchardLayout.astro`, add the button inside `#dock`, after `#sound-toggle`:

```astro
      <button type="button" id="stroll-toggle" class="corner-button" aria-pressed="false">Stroll</button>
```

Append to `src/styles/global.css`:

```css
#stroll-toggle[aria-pressed='true'] { border-color: var(--cyan); color: var(--cyan); }
```

In `src/orchard/extras.ts`, import `initStroll` from `'../ui/stroll'` and call `initStroll(handle);` after `initUrlFollow(handle);`.

- [ ] **Step 5: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/stroll.spec.ts tests/e2e/chrome.spec.ts`
Expected: all pass. The phone dock still fits on one bar at 390 px and 568 px (the chrome tests check `scrollWidth`).

- [ ] **Step 6: Commit**

```bash
git add src/ui/stroll.ts src/layouts/OrchardLayout.astro src/styles/global.css src/orchard/extras.ts tests/unit/ui/stroll.test.ts tests/e2e/stroll.spec.ts
git commit -m "feat(walk): Stroll walks the orchard by itself and hands control back on any input"
```

---

### Task 11: Weather by season

**Files:**
- Create: `src/orchard/weather.ts`, `src/orchard/weather-view.ts`
- Modify: `src/orchard/extras.ts` (`attachAtmosphere`), `harvest/harvest.ts` (charset)
- Test: `tests/unit/orchard/weather.test.ts` (create), `tests/unit/harvest/harvest.test.ts` (append)

**Interfaces:**
- Consumes:
  - `Season` and `SkyPhase` from `src/orchard/seasons.ts`
  - `atmosphereFor` (existing)
  - from Task 3: `handle.onFrame`, `handle.onBeforeRender((camera) => …)` and `handle.density()`
- Produces:
  - `type WeatherKind = 'snow' | 'petals' | 'fireflies' | 'pollen' | 'leaves'`
  - `interface WeatherStyle { glyphs: string[]; far: number; near: number; fall: number; sway: number; blink: boolean; size: number; low: boolean }`
  - `WEATHER_STYLES: Record<WeatherKind, WeatherStyle>`, `WEATHER_TEXT`, `WEATHER_RADIUS = 26`, `WEATHER_HEIGHT = 18`
  - `weatherFor(season: Season, phase: SkyPhase): WeatherKind`
  - `weatherCount(kind: WeatherKind, isPhone: boolean, reducedMotion: boolean): number`
  - `weatherDensity(quality: number): number`: thins weather before trees
  - `wrapAround(value: number, center: number, half: number): number`
  - `createWeatherView(scene, ctx, isPhone: boolean, reducedMotion: boolean): WeatherView`, where `WeatherView = { apply(kind: WeatherKind): void; update(dt: number, nowSec: number, cameraX: number, cameraZ: number): void; setDensity(fraction: number): void }`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/orchard/weather.test.ts
import { describe, expect, it } from 'vitest';
import { WEATHER_STYLES, WEATHER_TEXT, weatherCount, weatherDensity, weatherFor, wrapAround } from '../../../src/orchard/weather';

describe('weatherFor', () => {
  it('snows in winter, drifts petals in spring and tumbles leaves in autumn', () => {
    // #then
    expect(weatherFor('winter', 'day')).toBe('snow');
    expect(weatherFor('spring', 'night')).toBe('petals');
    expect(weatherFor('autumn', 'dawn')).toBe('leaves');
  });

  it('lights fireflies on summer evenings and drifts pollen by day', () => {
    // #then
    expect(weatherFor('summer', 'dusk')).toBe('fireflies');
    expect(weatherFor('summer', 'night')).toBe('fireflies');
    expect(weatherFor('summer', 'day')).toBe('pollen');
  });
});

describe('weatherCount', () => {
  it('uses 600 particles on a laptop and 200 on a phone', () => {
    // #then
    expect(weatherCount('snow', false, false)).toBe(600);
    expect(weatherCount('snow', true, false)).toBe(200);
  });

  it('keeps pollen sparse', () => {
    // #then
    expect(weatherCount('pollen', false, false)).toBeLessThan(600);
  });

  it('shows no fireflies under reduced motion', () => {
    // #then
    expect(weatherCount('fireflies', false, true)).toBe(0);
    expect(weatherCount('snow', false, true)).toBe(600);
  });
});

describe('weatherDensity', () => {
  it('thins weather away before the trees are touched', () => {
    // #then
    expect(weatherDensity(1)).toBe(1);
    expect(weatherDensity(0.75)).toBeCloseTo(0.5);
    expect(weatherDensity(0.5)).toBe(0);
    expect(weatherDensity(0.25)).toBe(0);
  });
});

describe('wrapAround', () => {
  it('keeps a value within half a span of the center', () => {
    // #then
    expect(wrapAround(31, 0, 26)).toBeCloseTo(-21);
    expect(wrapAround(-27, 0, 26)).toBeCloseTo(25);
    expect(wrapAround(5, 100, 26)).toBeCloseTo(109);
  });
});

describe('weather glyphs', () => {
  it('lists every glyph the styles draw', () => {
    // #then
    for (const style of Object.values(WEATHER_STYLES)) for (const g of style.glyphs) expect(WEATHER_TEXT).toContain(g);
  });
});
```

Append to `tests/unit/harvest/harvest.test.ts`, and import `WEATHER_TEXT` from `../../../src/orchard/weather`:

```ts
describe('collectCharset weather', () => {
  it('always carries the weather glyphs', () => {
    // #when
    const charset = collectCharset([], []);

    // #then
    for (const c of Array.from(WEATHER_TEXT)) expect(charset).toContain(c);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/weather.test.ts tests/unit/harvest/harvest.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/weather'`.

- [ ] **Step 3: Implement the pure weather module**

```ts
// src/orchard/weather.ts
import type { Season, SkyPhase } from './seasons';

export type WeatherKind = 'snow' | 'petals' | 'fireflies' | 'pollen' | 'leaves';

export interface WeatherStyle {
  glyphs: string[];
  far: number;
  near: number;
  fall: number;
  sway: number;
  blink: boolean;
  size: number;
  low: boolean;
}

export const WEATHER_RADIUS = 26;
export const WEATHER_HEIGHT = 18;
export const WEATHER_TEXT = "*·~,'";
const LAPTOP_COUNT = 600;
const PHONE_COUNT = 200;

export const WEATHER_STYLES: Record<WeatherKind, WeatherStyle> = {
  snow: { glyphs: ['*', '·'], far: 0xdff4ff, near: 0xeafdff, fall: 0.6, sway: 0.4, blink: false, size: 0.22, low: false },
  petals: { glyphs: ['·', '*'], far: 0xff8fcb, near: 0xffc4e4, fall: 0.35, sway: 0.9, blink: false, size: 0.2, low: false },
  fireflies: { glyphs: ['·'], far: 0xffbf47, near: 0xffd98a, fall: 0, sway: 0.5, blink: true, size: 0.3, low: true },
  pollen: { glyphs: ['·'], far: 0xfff1a8, near: 0xfff1a8, fall: 0.08, sway: 0.3, blink: false, size: 0.14, low: false },
  leaves: { glyphs: ['~', ',', "'", '*'], far: 0xff5ab4, near: 0xffbf47, fall: 0.9, sway: 1.2, blink: false, size: 0.24, low: false },
};

export function weatherFor(season: Season, phase: SkyPhase): WeatherKind {
  if (season === 'winter') return 'snow';
  if (season === 'spring') return 'petals';
  if (season === 'autumn') return 'leaves';
  return phase === 'dusk' || phase === 'night' ? 'fireflies' : 'pollen';
}

export function weatherCount(kind: WeatherKind, isPhone: boolean, reducedMotion: boolean): number {
  if (reducedMotion && kind === 'fireflies') return 0;
  const base = isPhone ? PHONE_COUNT : LAPTOP_COUNT;
  return kind === 'pollen' ? Math.round(base * 0.4) : base;
}

export function weatherDensity(quality: number): number {
  return Math.min(1, Math.max(0, (quality - 0.5) / 0.5));
}

export function wrapAround(value: number, center: number, half: number): number {
  const span = half * 2;
  const low = center - half;
  return low + ((((value - low) % span) + span) % span);
}
```

- [ ] **Step 4: Implement the view**

```ts
// src/orchard/weather-view.ts
import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { createGlyphMaterial } from './materials';
import type { ViewContext } from './tree-view';
import { WEATHER_HEIGHT, WEATHER_RADIUS, WEATHER_STYLES, weatherCount, wrapAround, type WeatherKind } from './weather';

export interface WeatherView {
  apply(kind: WeatherKind): void;
  update(dt: number, nowSec: number, cameraX: number, cameraZ: number): void;
  setDensity(fraction: number): void;
}

const MAX = 600;
const FIREFLY_TOP = 3;

export function createWeatherView(scene: THREE.Scene, ctx: ViewContext, isPhone: boolean, reducedMotion: boolean): WeatherView {
  const rng = seeded('weather');
  const positions = new Float32Array(MAX * 3);
  const glyph = new Float32Array(MAX);
  const alpha = new Float32Array(MAX).fill(1);
  const phase = Float32Array.from({ length: MAX }, () => rng() * Math.PI * 2);
  for (let i = 0; i < MAX; i++) {
    positions[i * 3] = (rng() * 2 - 1) * WEATHER_RADIUS;
    positions[i * 3 + 1] = rng() * WEATHER_HEIGHT;
    positions[i * 3 + 2] = (rng() * 2 - 1) * WEATHER_RADIUS;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(MAX), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: 0xffffff, near: 0xffffff, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  let kind: WeatherKind = 'snow';
  let count = 0;
  let fraction = 1;
  const applyRange = (): void => geometry.setDrawRange(0, Math.floor(count * fraction));

  return {
    apply(next: WeatherKind): void {
      kind = next;
      const style = WEATHER_STYLES[kind];
      count = weatherCount(kind, isPhone, reducedMotion);
      material.uniforms.uFarColor.value.set(style.far);
      material.uniforms.uNearColor.value.set(style.near);
      material.uniforms.uSize.value = style.size;
      for (let i = 0; i < MAX; i++) {
        glyph[i] = ctx.atlas.indexOf(style.glyphs[i % style.glyphs.length]);
        if (style.low) positions[i * 3 + 1] = 0.3 + rng() * FIREFLY_TOP;
        alpha[i] = 1;
      }
      geometry.attributes.aGlyph.needsUpdate = true;
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
      applyRange();
    },
    update(dt: number, nowSec: number, cameraX: number, cameraZ: number): void {
      const style = WEATHER_STYLES[kind];
      const n = Math.floor(count * fraction);
      const top = style.low ? FIREFLY_TOP + 0.3 : WEATHER_HEIGHT;
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        const p = phase[i];
        positions[j] = wrapAround(positions[j] + Math.sin(nowSec * 0.7 + p) * style.sway * dt, cameraX, WEATHER_RADIUS);
        positions[j + 2] = wrapAround(positions[j + 2] + Math.cos(nowSec * 0.5 + p) * style.sway * dt, cameraZ, WEATHER_RADIUS);
        const y = positions[j + 1] - style.fall * (0.7 + 0.6 * ((p * 7) % 1)) * dt + (style.low ? Math.sin(nowSec + p) * 0.2 * dt : 0);
        positions[j + 1] = y < 0 ? top : y > top ? 0.3 : y;
        if (style.blink) alpha[i] = 0.25 + 0.75 * Math.max(0, Math.sin(nowSec * 1.8 + p * 3));
      }
      geometry.attributes.position.needsUpdate = true;
      if (style.blink) geometry.attributes.aAlpha.needsUpdate = true;
    },
    setDensity(next: number): void {
      fraction = next;
      applyRange();
    },
  };
}
```

- [ ] **Step 5: Wire it into the atmosphere and the charset**

In `src/orchard/extras.ts`, `attachAtmosphere`, create the weather next to the sky view. Apply it in `update()`, drive it every frame, and thin it with density. Add these imports:

```ts
import { weatherDensity, weatherFor } from './weather';
import { createWeatherView } from './weather-view';
```

```ts
  const weather = createWeatherView(handle.scene, handle.ctx, handle.isPhone, handle.reducedMotion);
```

Inside `update()`, after `view.apply(atm);`:

```ts
    weather.apply(weatherFor(atm.season, atm.phase));
```

In the `onBeforeRender` density branch, after `view.setDensity(density);`:

```ts
      weather.setDensity(weatherDensity(density));
```

Next to `handle.onFrame((nowSec) => view.animate(nowSec));`, add:

```ts
  handle.onFrame((nowSec, dt) => weather.update(dt, nowSec, handle.camera.position.x, handle.camera.position.z));
```

`apply` runs inside `update()`, which runs before the `onBeforeRender` hook is registered. The weather is therefore populated before the first frame.

In `harvest/harvest.ts`, add `import { WEATHER_TEXT } from '../src/orchard/weather';`. Then add `addText(WEATHER_TEXT);` next to `addText(MARKER_TEXT);`.

- [ ] **Step 6: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/walk.spec.ts tests/e2e/atmosphere.spec.ts tests/e2e/life.spec.ts`
Expected: all pass. The phone draw-call test stays ≤ 40.

- [ ] **Step 7: Visual check**

Today's date is 2026-12-14, so it is winter. Screenshot station 3 on a laptop viewport and confirm that slow snow glyphs fall around the camera. To check every season, temporarily call `weather.apply('leaves')`, `'petals'` and `'fireflies'` in a browser console through a debug hook you remove before committing. Alternatively, describe the code path. Say which you did in the report.

- [ ] **Step 8: Commit**

```bash
git add src/orchard/weather.ts src/orchard/weather-view.ts src/orchard/extras.ts harvest/harvest.ts tests/unit
git commit -m "feat(sky): seasonal weather — snow, petals, fireflies, pollen and tumbling leaves"
```

---

### Task 12: Tree voices from data

**Files:**
- Create: `src/sound/voice.ts`
- Test: `tests/unit/sound/voice.test.ts`

**Interfaces:**
- Consumes:
  - `hashString` and `mulberry32` from `src/lib/prng.ts`
  - `degreeForLanguage` and `noteFrequency` from `src/sound/score.ts`
  - `newestCommit` from `src/orchard/timeline.ts` (Task 5)
  - `OverviewProject`
- Produces:
  - `VOICE_BPM = 72`, `STEP_CHOICES = [8, 12, 16]`, `VOICE_RANGE = 1.5`, `CLEARING_LEVEL = 0.25`, `MAX_VOICES = 2`
  - `interface Timbre { wave: OscillatorType; fmRatio: number; fmDepth: number; cutoff: number; q: number; attack: number; decay: number }`
  - `interface Voice { id: string; root: number; degrees: number[]; steps: number; pulses: number; rotation: number; register: number; timbre: Timbre; stepSeconds: number }`
  - `interface VoiceLevel { index: number; level: number; pan: number }`
  - `euclid(pulses: number, steps: number, rotation?: number): boolean[]`
  - `voiceFor(project: OverviewProject, now: Date): Voice`
  - `voiceMix(t: number, stationOf: number[], stationCount: number, screenX: number[]): VoiceLevel[]`: `screenX` runs from -1 to 1; the opening (`t < 0.5`) is quiet

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/sound/voice.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, TreeNode } from '../../../src/lib/types';
import { noteFrequency, PENTATONIC_C4 } from '../../../src/sound/score';
import { CLEARING_LEVEL, euclid, MAX_VOICES, STEP_CHOICES, voiceFor, voiceMix } from '../../../src/sound/voice';

const NOW = new Date('2026-12-14T12:00:00Z');
const nowSec = NOW.getTime() / 1000;
const DAY = 86_400;
const commit = (daysAgo: number, m = 'work'): CommitRecord => ({ t: nowSec - daysAgo * DAY, m, a: 1, d: 0, f: [] });
const tree = (lines: number): TreeNode => ({ name: 'root', lines, children: [] });
const project = (id: string, over: Partial<OverviewProject> = {}): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  languages: ['TypeScript'],
  ...over,
});
const inScale = (freq: number): boolean => {
  let f = freq;
  while (f >= 523.25) f /= 2;
  while (f < 261.62) f *= 2;
  return PENTATONIC_C4.some((p) => Math.abs(p - f) < 0.05);
};

describe('euclid', () => {
  it('spreads pulses evenly', () => {
    // #then
    expect(euclid(3, 8)).toEqual([true, false, false, true, false, false, true, false]);
    expect(euclid(5, 8).filter(Boolean)).toHaveLength(5);
  });

  it('rotates the pattern to the right', () => {
    // #then
    expect(euclid(3, 8, 1)).toEqual([false, true, false, false, true, false, false, true]);
  });
});

describe('voiceFor', () => {
  it('gives the same tree the same voice every time', () => {
    // #then
    expect(voiceFor(project('kept'), NOW)).toEqual(voiceFor(project('kept'), NOW));
  });

  it('gives different trees different voices', () => {
    // #when
    const a = voiceFor(project('kept'), NOW);
    const b = voiceFor(project('pancakemaker'), NOW);

    // #then
    expect([a.root, a.degrees.join(), a.steps]).not.toEqual([b.root, b.degrees.join(), b.steps]);
  });

  it('only ever plays notes of the shared pentatonic scale', () => {
    for (const id of ['a', 'b', 'c', 'kept', 'ehlo', 'open-points']) {
      // #when
      const v = voiceFor(project(id), NOW);

      // #then
      for (const d of v.degrees) expect(inScale(noteFrequency(d + v.register * 5))).toBe(true);
    }
  });

  it('keeps the rhythm musical: a known step count and at least two pulses', () => {
    // #when
    const v = voiceFor(project('kept', { commits: Array.from({ length: 200 }, (_, i) => commit(i % 80)) }), NOW);

    // #then
    expect(STEP_CHOICES).toContain(v.steps);
    expect(v.pulses).toBeGreaterThanOrEqual(2);
    expect(v.pulses).toBeLessThan(v.steps);
  });

  it('plays busier when the tree was tended more in the last 90 days', () => {
    // #when
    const quiet = voiceFor(project('kept', { commits: [commit(200)] }), NOW);
    const busy = voiceFor(project('kept', { commits: Array.from({ length: 60 }, (_, i) => commit(i)) }), NOW);

    // #then
    expect(busy.pulses).toBeGreaterThan(quiet.pulses);
  });

  it('sings lower for bigger trees and brighter when recently tended', () => {
    // #when
    const small = voiceFor(project('kept', { tree: tree(1_000), commits: [commit(1)] }), NOW);
    const big = voiceFor(project('kept', { tree: tree(80_000), commits: [commit(1)] }), NOW);
    const stale = voiceFor(project('kept', { tree: tree(1_000), commits: [commit(300)] }), NOW);

    // #then
    expect(big.register).toBeLessThan(small.register);
    expect(small.timbre.cutoff).toBeGreaterThan(stale.timbre.cutoff);
  });

  it('shifts the tune with a new commit but keeps the tree recognizable', () => {
    // #when
    const before = voiceFor(project('kept', { commits: [commit(3, 'feat: a')] }), NOW);
    const after = voiceFor(project('kept', { commits: [commit(1, 'fix: b'), commit(3, 'feat: a')] }), NOW);

    // #then
    expect(after.root).toBe(before.root);
    expect(after.timbre.wave).toBe(before.timbre.wave);
    expect([after.rotation, after.degrees.join()]).not.toEqual([before.rotation, before.degrees.join()]);
  });
});

describe('voiceMix', () => {
  const stationOf = [1, 2, 3, 4];

  it('sounds at most the two nearest trees, loudest at its own station', () => {
    // #when
    const mix = voiceMix(2, stationOf, 6, [0, 0.5, -0.5, 0.9]);

    // #then
    expect(mix).toHaveLength(MAX_VOICES);
    expect(mix[0]).toEqual({ index: 1, level: 1, pan: 0.4 });
  });

  it('keeps the opening quiet', () => {
    // #then
    expect(voiceMix(0, stationOf, 6, [0, 0, 0, 0])).toEqual([]);
  });

  it('plays every voice quietly together in the clearing', () => {
    // #when
    const mix = voiceMix(5, stationOf, 6, [0, 0, 0, 0]);

    // #then
    expect(mix.map((m) => m.level)).toEqual([CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL]);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/sound/voice.test.ts`
Expected: FAIL with `Cannot find module '../../../src/sound/voice'`.

- [ ] **Step 3: Implement the voices**

```ts
// src/sound/voice.ts
import { hashString, mulberry32 } from '../lib/prng';
import type { OverviewProject } from '../lib/types';
import { newestCommit } from '../orchard/timeline';
import { degreeForLanguage } from './score';

export interface Timbre {
  wave: OscillatorType;
  fmRatio: number;
  fmDepth: number;
  cutoff: number;
  q: number;
  attack: number;
  decay: number;
}

export interface Voice {
  id: string;
  root: number;
  degrees: number[];
  steps: number;
  pulses: number;
  rotation: number;
  register: number;
  timbre: Timbre;
  stepSeconds: number;
}

export interface VoiceLevel {
  index: number;
  level: number;
  pan: number;
}

export const VOICE_BPM = 72;
export const STEP_CHOICES = [8, 12, 16] as const;
export const VOICE_RANGE = 1.5;
export const CLEARING_LEVEL = 0.25;
export const MAX_VOICES = 2;
const DAY = 86_400;
const RECENT_DAYS = 90;
const BRIGHT_DAYS = 120;

const FAMILIES: Array<Omit<Timbre, 'cutoff'>> = [
  { wave: 'sine', fmRatio: 2, fmDepth: 0.6, q: 0.7, attack: 0.01, decay: 1.4 },
  { wave: 'triangle', fmRatio: 1, fmDepth: 0, q: 1.2, attack: 0.005, decay: 0.5 },
  { wave: 'square', fmRatio: 1, fmDepth: 0, q: 4, attack: 0.02, decay: 0.7 },
  { wave: 'sine', fmRatio: 3.5, fmDepth: 1.4, q: 0.9, attack: 0.002, decay: 0.9 },
  { wave: 'sawtooth', fmRatio: 1, fmDepth: 0, q: 2, attack: 0.08, decay: 1.8 },
];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function euclid(pulses: number, steps: number, rotation = 0): boolean[] {
  const pattern = Array.from({ length: steps }, (_, i) => (i * pulses) % steps < pulses);
  const r = ((rotation % steps) + steps) % steps;
  return [...pattern.slice(steps - r), ...pattern.slice(0, steps - r)];
}

export function voiceFor(project: OverviewProject, now: Date): Voice {
  const rng = mulberry32(hashString(project.entry.id));
  const root = Math.floor(rng() * 5);
  const cellLength = 4 + Math.floor(rng() * 3);
  const cell = Array.from({ length: cellLength }, () => root + Math.floor(rng() * 7) - 2);
  const steps = STEP_CHOICES[Math.floor(rng() * STEP_CHOICES.length)];
  const family = degreeForLanguage(project.languages[0] ?? null) ?? Math.floor(rng() * 10);
  const base = FAMILIES[family % FAMILIES.length];
  const fmRatio = base.fmRatio * (1 + (rng() - 0.5) * 0.1);

  const nowSec = now.getTime() / 1000;
  const recent = project.commits.filter((c) => nowSec - c.t <= RECENT_DAYS * DAY).length;
  const pulses = clamp(2 + Math.round(Math.log2(1 + recent)), 2, steps - 1);
  const lines = project.tree?.lines ?? 0;
  const register = lines > 50_000 ? -1 : lines > 5_000 ? 0 : 1;
  const newest = newestCommit(project);
  const days = newest === null ? 365 : (nowSec - newest) / DAY;
  const brightness = clamp(1 - days / BRIGHT_DAYS, 0.15, 1);

  const newestMessage = project.commits.find((c) => c.t === newest)?.m ?? '';
  const variation = hashString(`${newest ?? 0}:${newestMessage}`);
  const shift = (variation >>> 8) % cellLength;
  return {
    id: project.entry.id,
    root,
    degrees: [...cell.slice(shift), ...cell.slice(0, shift)],
    steps,
    pulses,
    rotation: variation % steps,
    register,
    timbre: { ...base, fmRatio, cutoff: 400 + brightness * 3600 },
    stepSeconds: ((60 / VOICE_BPM) * 4) / steps,
  };
}

export function voiceMix(t: number, stationOf: number[], stationCount: number, screenX: number[]): VoiceLevel[] {
  const pan = (i: number): number => Math.round(clamp((screenX[i] ?? 0) * 0.8, -0.8, 0.8) * 1000) / 1000;
  if (t < 0.5) return [];
  if (t > stationCount - 1.5) return stationOf.map((_, index) => ({ index, level: CLEARING_LEVEL, pan: pan(index) }));
  return stationOf
    .map((station, index) => ({ index, d: Math.abs(station - t) }))
    .filter(({ d }) => d < VOICE_RANGE)
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_VOICES)
    .map(({ index, d }) => ({ index, level: 1 - d / VOICE_RANGE, pan: pan(index) }));
}
```

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run tests/unit/sound/voice.test.ts`
Expected: PASS (11 tests). If the "different trees" test happens to collide for `kept` and `pancakemaker`, pick two other ids that differ. Never weaken the assertion.

- [ ] **Step 5: Commit**

```bash
git add src/sound/voice.ts tests/unit/sound/voice.test.ts
git commit -m "feat(sound): tree voices from each repo's hash, tuned by its recent history"
```

---

### Task 13: Voices in the soundscape, plus two sound fixes

**Files:**
- Create: `src/sound/voices.ts`
- Modify: `src/sound/engine.ts`, `src/ui/sound-toggle.ts`, `src/orchard/extras.ts`
- Test: `tests/unit/ui/sound-toggle.test.ts` (append), `tests/e2e/sound.spec.ts` (append)

**Interfaces:**
- Consumes:
  - from Task 12: `voiceFor`, `voiceMix`, `euclid`, `Voice` and `VoiceLevel`
  - `noteFrequency` (score)
  - from Task 3: `handle.screenOf`, `handle.cameraT()` and `handle.walk`
- Produces:
  - `createVoicePlayer(ctx: AudioContext, out: AudioNode, voices: Voice[]): VoicePlayer`, where `VoicePlayer = { setMix(levels: VoiceLevel[]): void; sprout(index: number): void; stop(): void }`
  - `createSoundEngine(win?: Window, opts?: { projects?: OverviewProject[]; now?: () => Date }): SoundEngine`
  - window events:
    - `orchard:voices` with `{ levels: VoiceLevel[] }`, dispatched every 250 ms by `attachVoices` in extras
    - `orchard:sprout` with `{ index: number }`, handled by the engine (Task 15 dispatches it)
  - **Fix: no gust at start.** The engine resets its scroll baseline in `start()`, so turning sound on never opens with a gust of air.
  - **Fix: the first "off" click is ignored by resume.** The stored-on resume listener ignores events that target the sound button itself, so the first "off" click never creates an audio context.

- [ ] **Step 1: Write the failing tests**

In `tests/unit/ui/sound-toggle.test.ts`, the existing `setup()` builds a fake button without `contains`. Real elements always have `contains`, and the new guard calls it, so change that line to:

```ts
    const button: EventTarget & { contains(node: unknown): boolean } = Object.assign(new EventTarget(), { setAttribute: () => {}, textContent: '', contains: (node: unknown) => node === button });
```

Then append the new test. It builds its own fakes, because a plain `EventTarget` cannot bubble a click from the button to the document.

```ts
describe('the stored-on resume', () => {
  it('ignores the click that turns sound off', () => {
    // #given
    const listeners = new Map<string, Array<(e: Event) => void>>();
    const button = Object.assign(new EventTarget(), {
      setAttribute: () => {},
      textContent: '',
      contains: (node: unknown) => node === button,
    });
    const doc = {
      getElementById: () => button,
      addEventListener: (name: string, fn: (e: Event) => void) => listeners.set(name, [...(listeners.get(name) ?? []), fn]),
      removeEventListener: () => {},
    } as unknown as Document;
    const storage = { getItem: () => 'on', setItem: () => {} };
    const win = { localStorage: storage } as unknown as Window;
    let starts = 0;
    initSoundToggle({ start: async () => { starts += 1; }, stop: () => {}, isRunning: () => false }, doc, win);

    // #when
    for (const fn of listeners.get('click') ?? []) fn({ target: button } as unknown as Event);

    // #then
    expect(starts).toBe(0);
  });
});
```

Append to `tests/e2e/sound.spec.ts`:

```ts
test('the nearest tree gets the loudest voice and the clearing plays them all', async ({ page }) => {
  // #given
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  const nextMix = () =>
    page.evaluate(
      () => new Promise<Array<{ index: number; level: number }>>((resolve) =>
        window.addEventListener('orchard:voices', (e) => resolve((e as CustomEvent<{ levels: Array<{ index: number; level: number }> }>).detail.levels), { once: true })),
    );

  // #when
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2, instant: true } })));
  await page.waitForTimeout(600);
  const atTree = await nextMix();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 99, instant: true } })));
  await page.waitForTimeout(600);
  const atClearing = await nextMix();

  // #then
  expect(atTree.length).toBeLessThanOrEqual(2);
  expect(Math.max(...atTree.map((v) => v.level))).toBeGreaterThan(0.9);
  expect(atClearing.length).toBeGreaterThan(2);
});

test('turning sound on at a tree builds its voice without errors', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'running', { timeout: 30_000 });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 2, instant: true } })));

  // #when
  await page.locator('#sound-toggle').click();
  await page.waitForTimeout(1_500);

  // #then
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/ui/sound-toggle.test.ts && npm run build && npx playwright test tests/e2e/sound.spec.ts`
Expected: FAIL. The resume starts the engine on the off-click, and no `orchard:voices` event is ever dispatched.

- [ ] **Step 3: Implement the voice player**

```ts
// src/sound/voices.ts
import { noteFrequency } from './score';
import { euclid, type Voice, type VoiceLevel } from './voice';

export interface VoicePlayer {
  setMix(levels: VoiceLevel[]): void;
  sprout(index: number): void;
  stop(): void;
}

const VOICE_GAIN = 0.16;
const LOOKAHEAD = 0.2;
const TICK_MS = 50;
const FADE = 0.5;

interface Lane {
  voice: Voice;
  pattern: boolean[];
  gain: GainNode;
  panner: StereoPannerNode;
  level: number;
  step: number;
  note: number;
  nextTime: number;
}

export function createVoicePlayer(ctx: AudioContext, out: AudioNode, voices: Voice[]): VoicePlayer {
  const lanes: Lane[] = voices.map((voice) => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner();
    gain.connect(panner).connect(out);
    return { voice, pattern: euclid(voice.pulses, voice.steps, voice.rotation), gain, panner, level: 0, step: 0, note: 0, nextTime: ctx.currentTime };
  });

  const play = (lane: Lane, degree: number, at: number, level = 1): void => {
    const { timbre, register } = lane.voice;
    const freq = noteFrequency(degree + register * 5);
    const osc = ctx.createOscillator();
    osc.type = timbre.wave;
    osc.frequency.setValueAtTime(freq, at);
    if (timbre.fmDepth > 0) {
      const mod = ctx.createOscillator();
      const depth = ctx.createGain();
      mod.frequency.setValueAtTime(freq * timbre.fmRatio, at);
      depth.gain.setValueAtTime(freq * timbre.fmDepth, at);
      mod.connect(depth).connect(osc.frequency);
      mod.start(at);
      mod.stop(at + timbre.attack + timbre.decay + 0.05);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(timbre.cutoff, at);
    filter.Q.setValueAtTime(timbre.q, at);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + timbre.attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + timbre.attack + timbre.decay);
    osc.connect(filter).connect(env).connect(lane.gain);
    osc.start(at);
    osc.stop(at + timbre.attack + timbre.decay + 0.05);
  };

  const tick = (): void => {
    const horizon = ctx.currentTime + LOOKAHEAD;
    for (const lane of lanes) {
      if (lane.level <= 0.001) {
        lane.nextTime = Math.max(lane.nextTime, ctx.currentTime);
        continue;
      }
      while (lane.nextTime < horizon) {
        if (lane.pattern[lane.step]) {
          play(lane, lane.voice.degrees[lane.note % lane.voice.degrees.length], lane.nextTime);
          lane.note += 1;
        }
        lane.step = (lane.step + 1) % lane.voice.steps;
        lane.nextTime += lane.voice.stepSeconds;
      }
    }
  };
  const timer = window.setInterval(tick, TICK_MS);

  return {
    setMix(levels: VoiceLevel[]): void {
      const t = ctx.currentTime;
      lanes.forEach((lane, index) => {
        const found = levels.find((l) => l.index === index);
        lane.level = found ? found.level : 0;
        lane.gain.gain.setTargetAtTime(lane.level * VOICE_GAIN, t, FADE);
        if (found) lane.panner.pan.setTargetAtTime(found.pan, t, 0.3);
      });
    },
    sprout(index: number): void {
      const lane = lanes[index];
      if (!lane) return;
      const t = ctx.currentTime;
      lane.gain.gain.setTargetAtTime(Math.max(lane.level, 0.6) * VOICE_GAIN, t, 0.05);
      lane.voice.degrees.forEach((degree, k) => play(lane, degree, t + k * 0.15, 0.8));
      lane.gain.gain.setTargetAtTime(lane.level * VOICE_GAIN, t + lane.voice.degrees.length * 0.15 + 1, FADE);
    },
    stop(): void {
      window.clearInterval(timer);
      for (const lane of lanes) {
        lane.gain.disconnect();
        lane.panner.disconnect();
      }
    },
  };
}
```

- [ ] **Step 4: Wire the voices into the engine and fix the two sound minors**

In `src/sound/engine.ts`:
- Change the signature to `export function createSoundEngine(win: Window = window, opts: { projects?: OverviewProject[]; now?: () => Date } = {}): SoundEngine`. Add `import type { OverviewProject } from '../lib/types';`, `import { voiceFor, type VoiceLevel } from './voice';` and `import { createVoicePlayer, type VoicePlayer } from './voices';`.
- Add `let voices: VoicePlayer | null = null;` next to the other state.
- In `start()`, in the branch that creates a new context:
  - set `lastScroll = win.scrollY;` right after `ctx = new AudioContext();`
  - after `startBed(ctx, master);`, add:

```ts
      voices = createVoicePlayer(ctx, master, (opts.projects ?? []).map((p) => voiceFor(p, (opts.now ?? (() => new Date()))())));
```

- Register two more listeners next to the others in `start()`:

```ts
      listen('orchard:voices', (e) => {
        voices?.setMix((e as CustomEvent<{ levels: VoiceLevel[] }>).detail.levels);
      });
      listen('orchard:sprout', (e) => {
        voices?.sprout((e as CustomEvent<{ index: number }>).detail.index);
      });
```

- In `stop()`, before closing the context, add `voices?.stop(); voices = null;`.

In `src/ui/sound-toggle.ts`, make the stored-on resume ignore the sound button. Its own click handler decides that click.

```ts
    const resume = (e: Event): void => {
      if (!on) return disarm();
      if (button.contains(e.target as Node | null)) return;
      engine
        .start()
        .then(() => {
          if (engine.isRunning()) disarm();
        })
        .catch((err: unknown) => console.warn('orchurate: could not start the sound', err));
    };
```

In `src/orchard/extras.ts`:
- pass the projects to the engine with `initSoundToggle(createSoundEngine(window, { projects: handle.overview.projects, now: options.now }));`
- add `attachVoices` and call it after `initSoundToggle(…)`. Import `voiceMix` from `'../sound/voice'`.

```ts
const VOICE_MIX_MS = 250;

function attachVoices(handle: OrchardHandle): void {
  window.setInterval(() => {
    const width = Math.max(1, handle.canvasHost.clientWidth);
    const xs = handle.views.map((_, i) => (handle.screenOf(i).x / width) * 2 - 1);
    const levels = voiceMix(handle.cameraT(), handle.walk.stationOf, handle.walk.stationCount, xs);
    window.dispatchEvent(new CustomEvent('orchard:voices', { detail: { levels } }));
  }, VOICE_MIX_MS);
}
```

- [ ] **Step 5: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/sound.spec.ts`
Expected: all pass, including the existing tests ("no AudioContext before a gesture", "stored on resumes on the first gesture").

- [ ] **Step 6: Commit**

```bash
git add src/sound src/ui/sound-toggle.ts src/orchard/extras.ts tests/unit/ui/sound-toggle.test.ts tests/e2e/sound.spec.ts
git commit -m "feat(sound): each tree hums as you pass and the clearing plays them all; no gust or stray context"
```

---

### Task 14: Birth times for Watch it grow

**Files:**
- Create: `src/orchard/growth.ts`
- Modify:
  - `harvest/history.ts`: per-file first-commit times
  - `harvest/harvest.ts`: the detail carries `births`
  - `src/lib/types.ts`: `ProjectDetail.births`
  - `src/orchard/tree-builder.ts`: `BuiltTree.segmentFiles`
- Test:
  - `tests/unit/orchard/growth.test.ts` (create)
  - `tests/unit/harvest/history.test.ts` (append)
  - `tests/unit/orchard/tree-builder.test.ts` (append)

**Ruling carried into this task:** the spec says Watch it grow needs no new harvest data. But details keep only the newest 300 commits, so in large repos most files would appear far too late. The harvest already reads the full `git log`, so it records each file's first-commit time as `births`. That adds a few KB per detail file.

**Interfaces:**
- Consumes: `CommitRecord`, `OverviewProject` and `ProjectDetail`; `parseGitLog`.
- Produces:
  - `parseGitLog(…)` also returns `births: number[]`: unix seconds for each file index, with 0 meaning never seen.
  - `ProjectDetail.births?: number[]`
  - `BuiltTree.segmentFiles: number[][]`: for each segment (6 floats in `segments`), the files beneath it
  - `growth.ts`:
    - `GROW_SECONDS = 15`, `GROW_STILLS = 5`, `NOT_GROWING = 1e9` (days)
    - `interface GrowWindow { start: number; end: number }` (seconds)
    - `toDays(t: number): number`
    - `fileBirths(fileCount: number, planted: number, births: number[] | undefined, commits: CommitRecord[]): number[]`
    - `glyphBirthDays(glyphFiles: ArrayLike<number>, fileBirth: number[], planted: number): Float32Array`
    - `segmentBirthDays(segmentFiles: number[][], fileBirth: number[], planted: number): Float32Array`: two vertices per segment
    - `growWindow(projects: OverviewProject[], now: Date): GrowWindow`
    - `plantedAt(p: OverviewProject, window: GrowWindow): number`
    - `growClock(elapsedSec: number, window: GrowWindow): number`
    - `growStills(window: GrowWindow, count?: number): number[]`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/unit/orchard/growth.test.ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, Zone } from '../../../src/lib/types';
import {
  fileBirths, glyphBirthDays, GROW_SECONDS, growClock, growStills, growWindow, plantedAt, segmentBirthDays, toDays,
} from '../../../src/orchard/growth';

const DAY = 86_400;
const commit = (t: number, f: number[]): CommitRecord => ({ t, m: 'm', a: 1, d: 0, f });
const project = (id: string, zone: Zone, planted: number | null): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: planted === null ? null : { t: planted, m: 'init' },
});

describe('fileBirths', () => {
  it('prefers the harvested first-commit times', () => {
    // #when
    const births = fileBirths(3, 100, [150, 0, 300], [commit(500, [0, 1])]);

    // #then
    expect(births).toEqual([150, 500, 300]);
  });

  it('falls back to the oldest recorded commit, then to the planting', () => {
    // #when
    const births = fileBirths(3, 100, undefined, [commit(500, [0]), commit(200, [0, 1])]);

    // #then
    expect(births).toEqual([200, 200, 100]);
  });

  it('never dates a file before its tree was planted', () => {
    // #then
    expect(fileBirths(1, 100, [50], [])).toEqual([100]);
  });
});

describe('birth days', () => {
  it('dates each glyph by its file and unknown files by the planting', () => {
    // #when
    const days = glyphBirthDays([0, 1, -1], [DAY * 2, DAY * 3], DAY);

    // #then
    expect(Array.from(days)).toEqual([2, 3, 1]);
  });

  it('dates each branch by its oldest file, on both of its vertices', () => {
    // #when
    const days = segmentBirthDays([[0, 1], [1], []], [DAY * 2, DAY * 3], DAY);

    // #then
    expect(Array.from(days)).toEqual([2, 2, 3, 3, 1, 1]);
  });
});

describe('growWindow', () => {
  it('runs from the earliest grove planting to now, leaving the vault out', () => {
    // #given
    const now = new Date(1_800_000_000 * 1000);

    // #when
    const window = growWindow([project('v', 'vault', 1_700_000_000), project('a', 'grove', 1_770_000_000), project('b', 'grove', 1_760_000_000)], now);

    // #then
    expect(window).toEqual({ start: 1_760_000_000, end: 1_800_000_000 });
  });

  it('plants seedlings at the very end', () => {
    // #then
    expect(plantedAt(project('s', 'grove', null), { start: 1, end: 9 })).toBe(9);
  });
});

describe('growClock and growStills', () => {
  it('sweeps the window over the replay', () => {
    // #given
    const window = { start: 1000, end: 2000 };

    // #then
    expect(growClock(0, window)).toBe(1000);
    expect(growClock(GROW_SECONDS / 2, window)).toBe(1500);
    expect(growClock(GROW_SECONDS * 3, window)).toBe(2000);
  });

  it('takes five evenly spaced stills ending today', () => {
    // #then
    expect(growStills({ start: 0, end: 500 })).toEqual([100, 200, 300, 400, 500]);
  });

  it('converts seconds to days', () => {
    // #then
    expect(toDays(DAY * 4)).toBe(4);
  });
});
```

Append to `tests/unit/harvest/history.test.ts`, inside the existing `describe('parseGitLog', …)` block. It uses that block's `output`.

```ts
  it('records when each file first appeared, across the whole history', () => {
    // #when
    const { births } = parseGitLog(output, pathIndex, 1);

    // #then
    expect(births).toEqual([100, 200]);
  });
```

Append to `tests/unit/orchard/tree-builder.test.ts`, inside `describe('buildTree', …)`:

```ts
  it('lists the files under every branch segment', () => {
    // #then
    expect(built.segmentFiles).toHaveLength(built.segments.length / 6);
    expect([...built.segmentFiles[0]].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(built.segmentFiles.some((files) => files.length === 1)).toBe(true);
  });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/growth.test.ts tests/unit/harvest/history.test.ts tests/unit/orchard/tree-builder.test.ts`
Expected: FAIL with the missing module, `births` undefined, and `segmentFiles` undefined.

- [ ] **Step 3: Implement**

```ts
// src/orchard/growth.ts
import type { CommitRecord, OverviewProject } from '../lib/types';

export const GROW_SECONDS = 15;
export const GROW_STILLS = 5;
export const NOT_GROWING = 1e9;
const DAY = 86_400;

export interface GrowWindow {
  start: number;
  end: number;
}

export function toDays(t: number): number {
  return t / DAY;
}

export function fileBirths(fileCount: number, planted: number, births: number[] | undefined, commits: CommitRecord[]): number[] {
  const oldest = Array<number>(fileCount).fill(Number.POSITIVE_INFINITY);
  for (const c of commits) for (const f of c.f) if (f >= 0 && f < fileCount && c.t < oldest[f]) oldest[f] = c.t;
  return oldest.map((fromCommits, i) => {
    const harvested = births?.[i] ?? 0;
    const known = harvested > 0 ? harvested : Number.isFinite(fromCommits) ? fromCommits : planted;
    return Math.max(known, planted);
  });
}

export function glyphBirthDays(glyphFiles: ArrayLike<number>, fileBirth: number[], planted: number): Float32Array {
  return Float32Array.from({ length: glyphFiles.length }, (_, i) => {
    const f = glyphFiles[i];
    return toDays(f >= 0 && f < fileBirth.length ? fileBirth[f] : planted);
  });
}

export function segmentBirthDays(segmentFiles: number[][], fileBirth: number[], planted: number): Float32Array {
  const days = new Float32Array(segmentFiles.length * 2);
  segmentFiles.forEach((files, s) => {
    const known = files.filter((f) => f >= 0 && f < fileBirth.length).map((f) => fileBirth[f]);
    const d = toDays(known.length ? Math.min(...known) : planted);
    days[s * 2] = d;
    days[s * 2 + 1] = d;
  });
  return days;
}

export function growWindow(projects: OverviewProject[], now: Date): GrowWindow {
  const end = now.getTime() / 1000;
  const planted = projects.filter((p) => p.entry.zone === 'grove' && p.firstCommit !== null).map((p) => p.firstCommit!.t);
  return { start: planted.length ? Math.min(...planted) : end - 30 * DAY, end };
}

export function plantedAt(p: OverviewProject, window: GrowWindow): number {
  return p.firstCommit?.t ?? window.end;
}

export function growClock(elapsedSec: number, window: GrowWindow): number {
  const f = Math.min(1, Math.max(0, elapsedSec / GROW_SECONDS));
  return window.start + f * (window.end - window.start);
}

export function growStills(window: GrowWindow, count = GROW_STILLS): number[] {
  return Array.from({ length: count }, (_, k) => window.start + ((k + 1) / count) * (window.end - window.start));
}
```

In `harvest/history.ts`, extend `parseGitLog`. The return type gains `births: number[]`. Create `const births = Array<number>(pathIndex.size).fill(0);` before the loop. Inside the per-line loop, right after `if (index !== undefined) f.add(index);`, add the following. The log runs newest to oldest, so the last write is the oldest.

```ts
      if (index !== undefined) births[index] = t;
```

Return `{ commits, totals, first, births }`.

In `src/lib/types.ts`, add `births?: number[];` to `ProjectDetail`.

In `harvest/harvest.ts`, destructure `births` from `parseGitLog(…)` and add it to `detail`:

```ts
    const { commits, totals, first, births } = parseGitLog(log, pathIndex, DETAIL_COMMITS);

    const detail: ProjectDetail = { id: entry.id, files: files.map((f) => f.path), glyphs, commits, births };
```

In `src/orchard/tree-builder.ts`:
- add `segmentFiles: number[][];` to `BuiltTree`
- in `buildTree`, collect the files under each segment. Replace the `grow` function and its call with:

```ts
  const segmentFiles: number[][] = [];
  const grow = (node: TreeNode, origin: V3, dir: V3, length: number): number[] => {
    const end = add(origin, mul(dir, length));
    segments.push(...origin, ...end);
    const slot = segmentFiles.length;
    segmentFiles.push([]);
    if (!node.children || node.children.length === 0) {
      const own = node.files ?? [];
      for (const f of own) twigs.set(f, end);
      segmentFiles[slot] = [...own];
      return segmentFiles[slot];
    }
    const kids = [...node.children].sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name));
    const [u, v] = basis(dir);
    const phase = rng() * Math.PI * 2;
    const below: number[] = [];
    kids.forEach((kid, k) => {
      const share = node.lines > 0 ? kid.lines / node.lines : 1 / kids.length;
      const tilt = kids.length === 1 ? 0.15 : 0.45 + rng() * 0.35;
      const azimuth = phase + k * GOLDEN_ANGLE + (rng() - 0.5) * 0.4;
      const sideways = add(mul(u, Math.cos(azimuth)), mul(v, Math.sin(azimuth)));
      const next = norm(add(add(mul(dir, Math.cos(tilt)), mul(sideways, Math.sin(tilt))), [0, 0.35, 0]));
      below.push(...grow(kid, end, next, Math.max(length * (0.5 + 0.4 * Math.sqrt(share)), 0.25 * scale)));
    });
    segmentFiles[slot] = below;
    return below;
  };
```

- return `segmentFiles` from `buildTree` (add it to the returned object)
- in `buildSeedling`, return `segmentFiles: [[], [], []]` inside `built`, one per segment: the stem and two leaves

The random draws happen in the same order as before, so existing tree shapes do not change. The existing "same shape every time" and "segments count" tests confirm this.

- [ ] **Step 4: Run the tests**

Run: `npm test && npx astro check`
Expected: all pass. One existing history test compares the whole result: `'returns nothing for empty output'`. Update its expectation to include the new field:

```ts
    expect(parseGitLog('', pathIndex)).toEqual({ commits: [], totals: { commits: 0, added: 0, deleted: 0 }, first: null, births: [0, 0] });
```

- [ ] **Step 5: Commit**

```bash
git add src/orchard/growth.ts harvest/history.ts harvest/harvest.ts src/lib/types.ts src/orchard/tree-builder.ts tests/unit
git commit -m "feat(grow): birth times for every file, glyph and branch, from the whole git history"
```

---

### Task 15: Watch it grow

**Files:**
- Create: `src/orchard/grow-view.ts`
- Modify:
  - `src/orchard/materials.ts`: `aBirth` and `uGrow` in the glyph shader, plus a branch material
  - `src/orchard/tree-view.ts`: `uGrow`, branch shader, `glyphFiles`, `births`, `setBirths`
  - `src/orchard/scene.ts`: `ctx.uGrow`, and passing `births`
  - `src/orchard/season-view.ts`: the branch tint goes through the uniform
  - `src/layouts/OrchardLayout.astro`: the clearing button
  - `src/orchard/extras.ts`
  - `src/styles/global.css`
- Test: `tests/e2e/grow.spec.ts` (create)

**Interfaces:**
- Consumes: Task 14's `growth.ts`, `BuiltTree.segmentFiles` and `ProjectDetail.births`; Task 3's `handle.loadAllDetails`, `handle.gotoStation` and `handle.walk`; Task 5's `monthLabel`; Task 13's `orchard:sprout`.
- Produces:
  - `ViewContext.uGrow: SharedUniform` (days; `NOT_GROWING` while idle)
  - `createGlyphMaterial({ …, uGrow? })`
  - `createBranchMaterial(o: { color: number; uGrow: SharedUniform }): THREE.ShaderMaterial` with uniforms `uColor`, `uOpacity` and `uGrow`
  - `TreeView.branches` is now `THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>`
  - new `TreeView` fields: `glyphFiles: number[]` and `births: number[] | undefined`
  - `TreeViewOptions.births?: number[]`
  - `setBirths(view: TreeView, glyphDays: Float32Array, segmentDays: Float32Array): void`
  - `createGrowController(handle: OrchardHandle, now: () => Date, status: HTMLElement | null): { start(): Promise<void>; stop(): void; running(): boolean }`
  - `body[data-growing]` is present while a replay runs
  - the markup `#grow-button` ("Watch it grow") and `#grow-status`

- [ ] **Step 1: Write the failing browser tests**

```ts
// tests/e2e/grow.spec.ts
import { expect, test, type Page } from '@playwright/test';

async function toClearing(page: Page, state: 'running' | 'frozen' = 'running'): Promise<void> {
  await page.goto('/#clearing');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', state, { timeout: 30_000 });
  await expect(page.locator('body')).toHaveAttribute('data-walk', 'clearing', { timeout: 10_000 });
}

test('Watch it grow replays the orchard month by month and restores it', async ({ page }) => {
  // #given
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await toClearing(page);

  // #when
  await page.locator('#grow-button').click();

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });
  await expect(page.locator('#grow-status')).toHaveText(/^[A-Z][a-z]{2} \d{4}$/, { timeout: 10_000 });
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 30_000 });
  await expect(page.locator('#grow-status')).toHaveText('');
  expect(errors).toEqual([]);
});

test('any key ends the replay early', async ({ page }) => {
  // #given
  await toClearing(page);
  await page.locator('#grow-button').click();
  await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });

  // #when
  await page.keyboard.press('Escape');

  // #then
  await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 2_000 });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('plays five stills and finishes', async ({ page }) => {
    // #given
    await toClearing(page, 'frozen');

    // #when
    await page.locator('#grow-button').click();

    // #then
    await expect(page.locator('body')).toHaveAttribute('data-growing', '', { timeout: 10_000 });
    await expect(page.locator('body')).not.toHaveAttribute('data-growing', '', { timeout: 20_000 });
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/grow.spec.ts`
Expected: FAIL, because there is no `#grow-button`.

- [ ] **Step 3: Teach the shaders about birth times**

In `src/orchard/materials.ts`:
- import `NOT_GROWING` from `'./growth'`
- in `GLYPH_VERTEX`, add `attribute float aBirth;` and `uniform float uGrow;`, and change `vAlpha = aAlpha;` to `vAlpha = aAlpha * step(aBirth, uGrow);`
- give `createGlyphMaterial` an optional `uGrow?: SharedUniform` parameter, and add `uGrow: o.uGrow ?? { value: NOT_GROWING },` to its uniforms

Geometries without an `aBirth` attribute read it as 0, so everything else stays visible.

Append the branch material:

```ts
const BRANCH_VERTEX = /* glsl */ `
  attribute float aBirth;
  uniform float uGrow;
  varying float vShow;
  void main() {
    vShow = step(aBirth, uGrow);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BRANCH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vShow;
  void main() {
    if (vShow < 0.5) discard;
    gl_FragColor = vec4(uColor, uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createBranchMaterial(o: { color: number; uGrow: SharedUniform }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0.22 }, uGrow: o.uGrow },
    vertexShader: BRANCH_VERTEX,
    fragmentShader: BRANCH_FRAGMENT,
    ...additive,
  });
}
```

- [ ] **Step 4: Carry birth times through the tree view**

In `src/orchard/tree-view.ts`:
- `ViewContext` gains `uGrow: SharedUniform`
- `TreeViewOptions` gains `births?: number[]`
- `TreeView.branches` becomes `THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>`, and `TreeView` gains `glyphFiles: number[]` and `births: number[] | undefined`
- every `createGlyphMaterial({ … })` call in this file passes `uGrow: ctx.uGrow`
- the glyph geometry gets `geometry.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n), 1));`
- replace the branch construction with:

```ts
  const branchGeometry = new THREE.BufferGeometry();
  branchGeometry.setAttribute('position', new THREE.BufferAttribute(built.segments, 3));
  branchGeometry.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(built.segments.length / 3), 1));
  const branches = new THREE.LineSegments(branchGeometry, createBranchMaterial({ color: baseFar, uGrow: ctx.uGrow }));
```

- in the returned object, add `glyphFiles: Array.from(files), births: options.births`
- `setHighlight` sets `view.branches.material.uniforms.uOpacity.value = on ? 0.4 : 0.22;`
- append:

```ts
export function setBirths(view: TreeView, glyphDays: Float32Array, segmentDays: Float32Array): void {
  (view.points.geometry.attributes.aBirth as THREE.BufferAttribute).copyArray(glyphDays).needsUpdate = true;
  (view.branches.geometry.attributes.aBirth as THREE.BufferAttribute).copyArray(segmentDays).needsUpdate = true;
}
```

In `src/orchard/season-view.ts`, line 96, change `view.branches.material.color.set(…)` to `view.branches.material.uniforms.uColor.value.set(…)`.

In `src/orchard/scene.ts`:
- create the context with `uGrow: { value: NOT_GROWING }`, imported from `./growth`
- in `upgrade`, pass `births: detail.births` in the `createTreeView` options

Search the code for any other `ViewContext` literal. `capture-mode` uses the scene's own, so none are expected. Add `uGrow` to any you find.

- [ ] **Step 5: Implement the grow controller**

```ts
// src/orchard/grow-view.ts
import type * as THREE from 'three';
import { fileBirths, glyphBirthDays, GROW_SECONDS, growClock, growStills, growWindow, NOT_GROWING, plantedAt, segmentBirthDays, toDays } from './growth';
import type { OrchardHandle } from './scene';
import { monthLabel } from './timeline';
import { setBirths } from './tree-view';

const STILL_MS = 1200;
const FADE_CLASS = 'station-fade';

export interface GrowController {
  start(): Promise<void>;
  stop(): void;
  running(): boolean;
}

export function createGrowController(handle: OrchardHandle, now: () => Date, status: HTMLElement | null): GrowController {
  let active = false;
  let frame: number | null = null;
  let timer: number | null = null;
  let hidden: THREE.Object3D[] = [];
  const body = document.body;
  const canvas = handle.renderer.domElement;
  const say = (text: string): void => {
    if (status) status.textContent = text;
  };

  const finish = (): void => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (timer !== null) window.clearTimeout(timer);
    frame = null;
    timer = null;
    handle.ctx.uGrow.value = NOT_GROWING;
    hidden.forEach((o) => (o.visible = true));
    hidden = [];
    active = false;
    body.removeAttribute('data-growing');
    say('');
    handle.requestRender();
  };

  const prepare = (): ReturnType<typeof growWindow> => {
    const window_ = growWindow(handle.overview.projects, now());
    handle.views.forEach((view) => {
      const project = handle.overview.projects.find((p) => p.entry.id === view.id)!;
      const planted = plantedAt(project, window_);
      const births = fileBirths(Math.max(view.files.length, ...view.glyphFiles.map((f) => f + 1), 0), planted, view.births, view.commits);
      setBirths(view, glyphBirthDays(view.glyphFiles, births, planted), segmentBirthDays(view.built.segmentFiles, births, planted));
      view.group.children.forEach((child) => {
        if (child !== view.points && child !== view.branches && child.visible) {
          child.visible = false;
          hidden.push(child);
        }
      });
    });
    return window_;
  };

  const sprouts = (clock: number, sprouted: Set<number>, window_: ReturnType<typeof growWindow>): void => {
    handle.overview.projects.forEach((p, index) => {
      if (!sprouted.has(index) && plantedAt(p, window_) <= clock) {
        sprouted.add(index);
        window.dispatchEvent(new CustomEvent('orchard:sprout', { detail: { index } }));
      }
    });
  };

  return {
    running: () => active,
    stop: () => {
      if (active) finish();
    },
    async start(): Promise<void> {
      if (active) return;
      active = true;
      body.setAttribute('data-growing', '');
      handle.gotoStation(handle.walk.stationCount - 1, true);
      say('Gathering the trees…');
      await handle.loadAllDetails((loaded, total) => say(`Gathering the trees ${loaded} / ${total}…`));
      if (!active) return;
      const window_ = prepare();
      const sprouted = new Set<number>();
      if (handle.reducedMotion) {
        const stills = growStills(window_);
        const show = (k: number): void => {
          if (!active) return;
          if (k >= stills.length) {
            finish();
            return;
          }
          handle.ctx.uGrow.value = toDays(stills[k]);
          say(monthLabel(stills[k]));
          sprouts(stills[k], sprouted, window_);
          canvas.classList.remove(FADE_CLASS);
          void canvas.offsetWidth;
          canvas.classList.add(FADE_CLASS);
          handle.requestRender();
          timer = window.setTimeout(() => show(k + 1), STILL_MS);
        };
        show(0);
        return;
      }
      const began = performance.now();
      const tick = (t: number): void => {
        if (!active) return;
        const elapsed = (t - began) / 1000;
        const clock = growClock(elapsed, window_);
        handle.ctx.uGrow.value = toDays(clock);
        say(monthLabel(clock));
        sprouts(clock, sprouted, window_);
        handle.requestRender();
        if (elapsed >= GROW_SECONDS + 1) finish();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
  };
}
```

- [ ] **Step 6: Add the button and wire it up**

In `src/layouts/OrchardLayout.astro`, inside `#clearing-actions`, add after the seed count:

```astro
        <button type="button" class="corner-button" id="grow-button">Watch it grow</button>
        <span class="grow-status" id="grow-status" aria-live="polite"></span>
```

Append to `src/styles/global.css`:

```css
.grow-status { color: var(--amber); font-size: 0.75rem; }
body[data-growing] .tag { display: none; }
```

In `src/orchard/extras.ts`, add `import { createGrowController } from './grow-view';`, then this function, and call `attachGrow(handle, options.now);` in the non-capture branch:

```ts
function attachGrow(handle: OrchardHandle, now: () => Date): void {
  const button = document.getElementById('grow-button');
  if (!button) return;
  const grow = createGrowController(handle, now, document.getElementById('grow-status'));
  button.addEventListener('click', () => {
    if (grow.running()) {
      grow.stop();
      return;
    }
    grow.start().catch((err: unknown) => {
      console.warn('orchurate: Watch it grow could not start', err);
      grow.stop();
    });
  });
  const cancel = (e: Event): void => {
    if (!grow.running()) return;
    const onButton = button.contains(e.target as Node | null);
    const activating = e instanceof KeyboardEvent && (e.key === 'Enter' || e.key === ' ');
    if (onButton && (e.type !== 'keydown' || activating)) return;
    grow.stop();
  };
  for (const name of ['wheel', 'touchstart', 'keydown']) document.addEventListener(name, cancel, { capture: true, passive: true });
}
```

- [ ] **Step 7: Run the tests and refresh the data**

Run: `npm test && npx astro check && GITHUB_TOKEN=$(gh auth token) npm run harvest && npm run build && npm run check:size && npx playwright test tests/e2e/grow.spec.ts tests/e2e/walk.spec.ts tests/e2e/capture.spec.ts tests/e2e/life.spec.ts`
Expected: all pass. The detail files now carry `births`, and every detail file stays under its 250 KB budget.

- [ ] **Step 8: Visual check**

Take screenshots at the clearing at three moments, 2 s, 7 s and 13 s after pressing Watch it grow. Confirm and describe:
- bare ground early
- the earliest trees sprouting
- the spiral filling in toward the center as the month label advances

- [ ] **Step 9: Commit**

```bash
git add src/orchard src/layouts/OrchardLayout.astro src/styles/global.css tests/e2e/grow.spec.ts
git commit -m "feat(grow): Watch it grow replays the orchard from bare ground, commit by commit"
```

---

### Task 16: Capture and share-image fixes

**Files:**
- Modify: `src/orchard/capture.ts`, `src/ui/capture-menu.ts`, `scripts/capture-og.ts`
- Test: `tests/unit/orchard/capture.test.ts` (append), `tests/e2e/capture.spec.ts` (append)

**Interfaces:**
- Produces:
  - `renderLimit(maxTexture: number, maxRenderbuffer: number, maxViewport: [number, number]): number`
  - `maxRenderSize(renderer)` now also respects `MAX_VIEWPORT_DIMS`
  - `renderPng` throws `Error('the graphics card could not make a render target of W×H')` when the framebuffer is incomplete, instead of saving a black image
  - the capture menu closes after a choice and on Escape
  - `capture-og.ts` stops at once on `data-capture-error`

- [ ] **Step 1: Write the failing tests**

Append to `tests/unit/orchard/capture.test.ts`, and add `renderLimit` to its import:

```ts
describe('renderLimit', () => {
  it('takes the smallest of the texture, renderbuffer and viewport limits', () => {
    // #then
    expect(renderLimit(16384, 16384, [8192, 8192])).toBe(8192);
    expect(renderLimit(4096, 16384, [16384, 16384])).toBe(4096);
    expect(renderLimit(16384, 16384, [16384, 4000])).toBe(4000);
  });
});
```

Append to `tests/e2e/capture.spec.ts`:

```ts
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
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/capture.test.ts && npm run build && npx playwright test tests/e2e/capture.spec.ts`
Expected: FAIL. `renderLimit` is not exported, and the menu stays open.

- [ ] **Step 3: Implement**

In `src/orchard/capture.ts`, replace `maxRenderSize` with:

```ts
export function renderLimit(maxTexture: number, maxRenderbuffer: number, maxViewport: [number, number]): number {
  return Math.min(maxTexture, maxRenderbuffer, maxViewport[0], maxViewport[1]);
}

export function maxRenderSize(renderer: THREE.WebGLRenderer): number {
  const gl = renderer.getContext();
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  return renderLimit(renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, [viewport[0], viewport[1]]);
}
```

In `renderPng`, right after `renderer.setRenderTarget(target);`, add:

```ts
    const gl = renderer.getContext();
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`the graphics card could not make a render target of ${size.width}×${size.height}`);
    }
```

The existing `finally` restores the camera and render target, and the menu's `catch` shows "Capture failed. Try a smaller size."

In `src/ui/capture-menu.ts`:
- add a `close` helper and call it in the `finally` block and on Escape:

```ts
  const close = (): void => {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) close();
  });
```

- in the item handler's `finally`, after `menu.removeAttribute('aria-busy');`, add `close();`

The status line lives inside the menu, so after a choice the visitor sees the download itself. Also set `button.title = status.textContent ?? ''` in `finally` before closing, so the last result stays available on hover. The unit test in `tests/unit/ui/capture-menu.test.ts` builds a fake `doc` without `addEventListener`. Add `addEventListener: () => {}` to that fake's object literal.

In `scripts/capture-og.ts`, change the wait inside `capture` so it stops at once on an error:

```ts
  await page.waitForSelector('body[data-capture-ready="true"], body[data-capture-error]', { timeout: 60_000 });
  const failed = await page.evaluate(() => document.body.dataset.captureError ?? null);
  if (failed !== null) throw new Error(`capture page reported: ${failed}`);
```

- [ ] **Step 4: Run the tests**

Run: `npm test && npx astro check && npm run build && npm run capture:og && npx playwright test tests/e2e/capture.spec.ts tests/e2e/capture-mode.spec.ts`
Expected: all pass. Every share image is captured.

- [ ] **Step 5: Commit**

```bash
git add src/orchard/capture.ts src/ui/capture-menu.ts scripts/capture-og.ts tests/unit tests/e2e/capture.spec.ts
git commit -m "fix(capture): respect the viewport limit, never save a black image, close the menu, fail share captures fast"
```

---

### Task 17: The seed bed moves to the clearing; guestbook and llms fixes

**Files:**
- Modify:
  - `src/orchard/nursery.ts`: positions and the `seedScale` guard
  - `src/orchard/nursery-view.ts`: merged geometry and density
  - `src/orchard/extras.ts` (`attachNursery`)
  - `harvest/guestbook.ts`: no empty seeds
  - `harvest/harvest.ts`: keep 60 seeds
  - `src/lib/llms.ts`
- Test: `tests/unit/orchard/nursery.test.ts`, `tests/unit/harvest/guestbook.test.ts`, `tests/unit/harvest/harvest.test.ts`, `tests/unit/lib/seo.test.ts`

**Interfaces:**
- Consumes: `CLEARING_RADIUS` (Task 1), `NURSERY_MAX`.
- Produces:
  - `NURSERY_INNER = 2.5`
  - `nurseryPositions(count: number): { x: number; z: number }[]`: a phyllotaxis ring around the clearing center (0, 0), between `NURSERY_INNER` and `CLEARING_RADIUS * 0.7`
  - `seedScale` returns 1 for an unparseable `createdAt`
  - `NurseryView` gains `setDensity(fraction: number): void` and uses one Points object per material
  - `toSeeds` drops seeds whose text is empty after trimming and removing the golden marker
  - `harvestAll` keeps only the newest `NURSERY_MAX` seeds in the overview
  - `llmsTxt` omits the `## Seed vault` section when there are no vault projects

- [ ] **Step 1: Write the failing tests**

In `tests/unit/orchard/nursery.test.ts`, replace the "places seeds inside the bed before the first tree" test with the following. Add `NURSERY_INNER` and `seedScale` to the import if missing, and import `CLEARING_RADIUS` from `../../../src/orchard/spiral`.

```ts
  it('rings the seeds around the clearing center, the same way every time', () => {
    // #when
    const spots = nurseryPositions(60);

    // #then
    expect(spots).toEqual(nurseryPositions(60));
    for (const s of spots) {
      const r = Math.hypot(s.x, s.z);
      expect(r).toBeGreaterThanOrEqual(NURSERY_INNER);
      expect(r).toBeLessThanOrEqual(CLEARING_RADIUS * 0.7);
    }
  });

  it('grows a seed with an unreadable date to full size instead of vanishing', () => {
    // #then
    expect(seedScale('not a date', new Date('2026-12-14T00:00:00Z'))).toBe(1);
  });
```

Append to `tests/unit/harvest/guestbook.test.ts`, inside `describe('toSeeds', …)`:

```ts
  it('drops comments that are empty once the golden marker is removed', () => {
    // #given
    const marker = goldenMarker('✦');

    // #when
    const seeds = toSeeds([comment({ bodyText: '   ' }), comment({ bodyText: marker }), comment({ bodyText: `${marker} hi` })], '✦');

    // #then
    expect(seeds.map((s) => s.text)).toEqual(['hi']);
  });
```

Append inside `describe('harvestAll', …)` in `tests/unit/harvest/harvest.test.ts`. It reuses that file's `deps()` and `okFetch`, and also needs `FetchFn`, which the file already imports.

```ts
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
```

In `tests/unit/lib/seo.test.ts`, append inside `describe('llms.txt', …)`:

```ts
  it('leaves out the seed vault heading when there is no vault', () => {
    // #given
    const groveOnly = { ...overview, projects: overview.projects.filter((p) => p.entry.zone === 'grove') };

    // #when
    const text = llmsTxt(groveOnly);

    // #then
    expect(text).not.toContain('## Seed vault');
  });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run tests/unit/orchard/nursery.test.ts tests/unit/harvest/guestbook.test.ts tests/unit/harvest/harvest.test.ts tests/unit/lib/seo.test.ts`
Expected: FAIL for each new test.

- [ ] **Step 3: Implement**

In `src/orchard/nursery.ts`, replace `BED`, `COLS` and `nurseryPositions`, and guard `seedScale`. Add the import `import { CLEARING_RADIUS } from './spiral';`.

```ts
export const NURSERY_INNER = 2.5;
const GOLDEN_ANGLE = 2.399963;

export function seedScale(createdAt: string, now: Date): number {
  const born = Date.parse(createdAt);
  if (!Number.isFinite(born)) return 1;
  const days = Math.max(0, (now.getTime() - born) / DAY_MS);
  return 0.25 + 0.75 * Math.min(1, days / GROW_DAYS);
}

export function nurseryPositions(count: number): { x: number; z: number }[] {
  const rng = seeded('nursery');
  const outer = CLEARING_RADIUS * 0.7;
  return Array.from({ length: count }, (_, i) => {
    const r = NURSERY_INNER + (outer - NURSERY_INNER) * Math.sqrt((i + 0.5) / Math.max(1, count));
    const angle = i * GOLDEN_ANGLE + (rng() - 0.5) * 0.2;
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
  });
}
```

Replace `src/orchard/nursery-view.ts` with a merged, thinnable version:

```ts
// src/orchard/nursery-view.ts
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
  setDensity(fraction: number): void;
}

function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

interface Bucket {
  positions: number[];
  glyphs: number[];
}

function bucketPoints(bucket: Bucket, material: THREE.ShaderMaterial, shuffleKey: string): THREE.Points {
  const n = bucket.glyphs.length;
  const order = Array.from({ length: n }, (_, i) => i);
  const rng = seeded(shuffleKey);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const positions = new Float32Array(n * 3);
  const glyphs = new Float32Array(n);
  order.forEach((from, to) => {
    positions.set(bucket.positions.slice(from * 3, from * 3 + 3), to * 3);
    glyphs[to] = bucket.glyphs[from];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyphs, 1));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(n), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  return new THREE.Points(geometry, material);
}

export function createNursery(scene: THREE.Scene, ctx: ViewContext, allSeeds: Seed[], now: Date): NurseryView {
  const seeds = visibleSeeds(allSeeds);
  const spots = nurseryPositions(seeds.length);
  const centers: V3[] = [];
  const grove: Bucket = { positions: [], glyphs: [] };
  const gold: Bucket = { positions: [], glyphs: [] };
  seeds.forEach((seed, i) => {
    const rng = seeded(seed.author, seed.createdAt);
    const letters = Array.from(seed.text).filter((c) => !/\s/.test(c));
    const source = letters.length ? letters : ['·'];
    const count = seedGlyphCount(seed.text);
    const height = SEED_FULL_HEIGHT * seedScale(seed.createdAt, now);
    const { x, z } = spots[i];
    const bucket = seed.golden ? gold : grove;
    for (let k = 0; k < count; k++) {
      const onStem = k < count * 0.3;
      const y = onStem ? (k / (count * 0.3)) * height * 0.6 : height * 0.75 + gauss(rng) * height * 0.18;
      const spread = onStem ? 0.03 : height * 0.22;
      bucket.positions.push(x + gauss(rng) * spread, Math.max(0.02, y), z + gauss(rng) * spread);
      bucket.glyphs.push(ctx.atlas.indexOf(source[k % source.length]));
    }
    centers.push([x, height * 0.6, z]);
  });
  const material = (far: number, near: number): THREE.ShaderMaterial =>
    createGlyphMaterial({ texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far, near, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow });
  const layers = [
    { points: bucketPoints(grove, material(PALETTE.grove, PALETTE.groveNear), 'nursery-grove'), count: grove.glyphs.length },
    { points: bucketPoints(gold, material(PALETTE.gold, PALETTE.gold), 'nursery-gold'), count: gold.glyphs.length },
  ].filter((layer) => layer.count > 0);
  for (const layer of layers) scene.add(layer.points);
  return {
    seeds,
    centers,
    setDensity(fraction: number): void {
      for (const layer of layers) layer.points.geometry.setDrawRange(0, Math.max(1, Math.floor(layer.count * fraction)));
    },
  };
}
```

In `src/orchard/extras.ts`, `attachNursery`:
- hide the tag while dragging. At the start of the `pointermove` listener, add:

```ts
    if (e.buttons) {
      tag.hidden = true;
      return;
    }
```

- thin the seeds with the quality density:

```ts
  let density = handle.density();
  handle.onBeforeRender(() => {
    if (handle.density() === density) return;
    density = handle.density();
    nursery.setDensity(density);
  });
```

In `harvest/guestbook.ts`, `toSeeds`, filter out empty texts after mapping. Add `.filter((s) => s.text.length > 0)` before `.sort(…)`.

In `harvest/harvest.ts`, keep the newest 60, importing `NURSERY_MAX` from `'../src/orchard/nursery'`:

```ts
      guestbook = toSeeds(comments, anomaly?.char ?? null).slice(0, NURSERY_MAX);
```

In `src/lib/llms.ts`, build the vault section only when there are vault projects:

```ts
  const vaultSection = vault.length ? ['## Seed vault', '', 'Open source projects by others that share our vibe.', '', ...vault, ''] : [];
  return ['# orchurate', '', `> ${SITE_DESCRIPTION}`, '', WHAT_IS, '', '## Projects', '', ...grove, '', ...vaultSection].join('\n');
```

- [ ] **Step 4: Run the tests**

Run: `npm test && npx astro check && npm run build && npx playwright test tests/e2e/walk.spec.ts tests/e2e/grow.spec.ts tests/e2e/guestbook.spec.ts tests/e2e/seo.spec.ts`
Expected: all pass. The phone draw-call test stays ≤ 40 with the merged nursery.

- [ ] **Step 5: Commit**

```bash
git add src/orchard/nursery.ts src/orchard/nursery-view.ts src/orchard/extras.ts harvest/guestbook.ts harvest/harvest.ts src/lib/llms.ts tests/unit
git commit -m "feat(guestbook): seed bed rings the clearing; merged, thinnable seeds; no empty or excess seeds"
```

---

### Task 18: Every test reads given, when, then

**Files:**
- Create: `tests/unit/test-style.test.ts`
- Modify: every file under `tests/unit/**` and `tests/e2e/**` that the new test flags

**Interfaces:**
- Produces: a test that fails when any `it(` or `test(` body lacks a `// #then` comment

- [ ] **Step 1: Write the failing style test**

```ts
// tests/unit/test-style.test.ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(test|spec)\.ts$/.test(name) ? [path] : [];
  });
}

function bodiesWithoutThen(source: string): string[] {
  const missing: string[] = [];
  const opener = /^\s*(?:it|test)\(\s*(['"`])(.+?)\1/gm;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(source)) !== null) {
    let depth = 0;
    let started = false;
    let end = match.index;
    for (let i = source.indexOf('{', match.index); i < source.length; i++) {
      if (source[i] === '{') {
        depth += 1;
        started = true;
      } else if (source[i] === '}') {
        depth -= 1;
      }
      if (started && depth === 0) {
        end = i;
        break;
      }
    }
    if (!source.slice(match.index, end).includes('// #then')) missing.push(match[2]);
  }
  return missing;
}

describe('test style', () => {
  it('marks the outcome of every test with // #then', () => {
    // #given
    const all = [...files('tests/unit'), ...files('tests/e2e')];

    // #when
    const offenders = all.flatMap((file) => bodiesWithoutThen(readFileSync(file, 'utf8')).map((name) => `${file}: ${name}`));

    // #then
    expect(offenders).toEqual([]);
  });
});
```

- [ ] **Step 2: Run it to see the offenders**

Run: `npx vitest run tests/unit/test-style.test.ts`
Expected: FAIL, listing every test without `// #then`. About 80 were noted in the last review.

- [ ] **Step 3: Add the phase comments**

For each listed test, add the phase comments the owner's rule asks for, without changing any statement:
- `// #given` above the setup lines, if there are any
- `// #when` above the action, if it is separate from the assertion
- `// #then` above the first `expect`

For a one-line test such as `it('x', () => { expect(f(1)).toBe(2); })`, expand it to:

```ts
  it('x', () => {
    // #then
    expect(f(1)).toBe(2);
  });
```

Do not merge, split, rename or delete tests, and do not touch assertions.

- [ ] **Step 4: Run the whole suite**

Run: `npm test && npx astro check && npx playwright test --list > /dev/null`
Expected: all unit tests pass, including the style test. The Playwright test list still loads, which shows the e2e files parse.

- [ ] **Step 5: Commit**

```bash
git add tests
git commit -m "test: mark given, when and then in every test, and keep it that way"
```

---

### Task 19: Budgets, README, share images and the full pipeline

**Files:**
- Modify: `scripts/budgets.ts`, `tests/unit/scripts/budgets.test.ts`, `README.md`

**Interfaces:**
- Produces: `JS_BUDGET = 165 * 1024`

- [ ] **Step 1: Tighten the JavaScript budget**

In `scripts/budgets.ts`, change `export const JS_BUDGET = 300 * 1024;` to `export const JS_BUDGET = 165 * 1024;`. In `tests/unit/scripts/budgets.test.ts`, update any literal that assumes 300 KB so it uses `JS_BUDGET`. The spec allows today's 150 KB plus at most 15 KB.

- [ ] **Step 2: Update the README**

In `README.md`, replace the intro bullet list with:

```markdown
- The page is one walk through a spiral orchard: trees stand in the order they
  were planted, oldest on the outside, and the path winds in to a clearing at
  the center where Watch it grow replays the whole orchard from bare ground.
- Each tree's shape is its repository's folders and files; every glowing
  character is sampled from its real source. Amber pulses rising up the trunks
  are real commits; recently tended trees pulse twice as often.
- The nearest tree shows a caption with its real site, its code and when it was
  last tended; the URL follows the walk, so any moment is shareable.
- The sky follows the visitor's clock and season: stars, tonight's moon, an
  aurora, a forest on the horizon, fog and seasonal weather.
- Stroll walks the orchard by itself. With sound on, every tree hums a voice
  generated from its repository, all in one key.
- Capture saves wallpapers, a hidden golden Anomaly unlocks extras, and a
  GitHub Discussions guestbook grows visitors' messages into seeds.
- Without JavaScript or WebGL the page is a plain list with every link.
```

- [ ] **Step 3: Run the whole pipeline**

Run: `npm test && npx astro check && GITHUB_TOKEN=$(gh auth token) npm run harvest && npm run build && npm run capture:og && npm run check:size && npm run test:e2e`
Expected:
- all unit tests pass
- 0 type errors
- every share image is captured, with home showing the spiral from the clearing
- the size budgets pass, with JavaScript ≤ 165 KB
- every browser test passes

- [ ] **Step 4: Look at the share images**

Open `dist/og/home.png` and two project images. Confirm that home shows the whole spiral and that each project image frames its own tree. Describe them in the report.

- [ ] **Step 5: Commit**

```bash
git add scripts/budgets.ts tests/unit/scripts/budgets.test.ts README.md
git commit -m "docs: the spiral journey; tighten the JavaScript budget to 165 KB"
```


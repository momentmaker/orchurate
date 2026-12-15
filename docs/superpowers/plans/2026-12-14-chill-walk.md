# Chill Walk Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make walking the orchard feel smooth and calm. That means a smooth camera path, a camera on a spring, one travel animator, slower Stroll pacing, and five ambient touches: breeze, footsteps, a glowing garden path, dawn and dusk motes, and daydream.

**Architecture:**
- Scroll position stays the single source of truth for where the visitor is.
- A pure camera-path module turns a fractional station `t` into a pose on a centripetal Catmull-Rom spline through the station viewpoints, with arc-length pacing.
- A critically damped spring moves the camera's `t` toward the scroll-derived target.
- A traveller module owns every programmatic scroll.
- The ambient touches reuse existing layers: shader uniforms, per-particle attributes and camera offsets. No new draw calls are added.

**Tech Stack:** Astro 7, Three.js r187 (ShaderMaterial point sprites), TypeScript, Vitest (node environment), Playwright (`webgl` and `no-webgl` projects, preview server on :4321 serving `dist/`).

**Spec:** `docs/superpowers/specs/2026-12-14-orchurate-chill-walk-design.md`

## Global Constraints

- Branch `feat/chill-walk`. Never push, merge, or change GitHub settings.
- No comments that restate code, and no commented-out code.
- No floating promises: every promise is awaited, or has a `.catch` that warns with context (`console.warn('orchurate: …', err)`).
- Explicit return types on exported functions. No `any`, no `@ts-ignore`.
- Tests use `// #given`, `// #when`, `// #then` comments. Test names describe the scenario.
- kebab-case file names, SCREAMING_SNAKE_CASE constants, American English.
- Every commit compiles (`npx astro check` → 0 errors) and passes the tests that exist at that commit (`npm test`).
- Commit messages end with your own model's attribution line, e.g. `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- No new draw calls. The phone peak stays ≤ 40 (`tests/e2e/nursery.spec.ts`).
- `JS_BUDGET` becomes 172 KB gzip (`npm run build && npm run check:size`).
- The touches are absent under `prefers-reduced-motion`, except the path glow. Captures render with the breeze calmed.
- No new sounds.

## Plan rulings against the spec

These were measured or decided while writing the plan. They are binding for implementers.

- **R1. Speed cap.** The spec's §3.3 cap of 9 world units per second is replaced by `MAX_T_SPEED = 0.8` stations per second.
  - **Why:** on the real layout, consecutive viewpoints are 22–46 units apart, and the last tree to the clearing is 90 units (laptop) or 211 units (portrait phone). A world-unit cap would make the rise into the clearing take 10–23 s.
  - **Measured:** against wheel notches, the spring changes speed by at most 0.063 stations/s per frame, against 0.967 for today's chase. A one-tree step settles in 2.3 s.
- **R2. Eased clearing segment.** The segment into the clearing is eased in and out within its own length (sine in-out on `u`). The steep rise starts and ends gently.
- **R3. Gaze faces forward.** The gaze always looks toward the next station (increasing `t`), even while scrolling back.
  - **Why:** the spec says "direction of travel". Flipping the gaze on every upward nudge would spin the view 180°. Stepping back while facing the next tree reads as backing away.
  - The path glow follows the same rule. The spec already says it points toward the next tree at rest.
- **R4. Gust span.** A gust front runs 48 units, centered on where the camera stands when the gust starts. At 6 units/s that takes 8 s, so gusts that start every 8–15 s never overlap and one shader front suffices.
- **R5. Footsteps between trees only.** Footsteps bob only on tree-to-tree stretches. The opening walk-in and the rise into the clearing don't bob.
- **R6. Captures.** `renderPng` calms the breeze for the render. Bob and daydream need nothing extra: clicking the capture button is input, which ends daydream, and captures happen at rest, where the bob is zero.
- **R7. Reduced motion.** Rest drift is off under reduced motion; the camera already snaps to the nearest station there.
- **R8. Wheel cancels.** Any non-pinch wheel event cancels a running travel. `wheelMovesWalk`, `followPending`, `nextTarget` and `PendingTarget` are deleted, and `stepFrom` replaces `nextTarget`.

## Review Focus

1. **Trackpad momentum.** On macOS, scroll events keep arriving after the finger lifts. Rest drift must wait until 450 ms after the *last* scroll event, never fight the glide. Test in Task 3.
2. **Foreign scrolls during a travel.** If the visitor drags the scrollbar or presses PageDown during a travel, the travel cancels at once instead of tugging the page back. Test in Task 3.
3. **Hidden tab during a travel.** When the visitor returns, the travel lands exactly on its target with no overshoot and resolves as arrived. Test in Task 3.
4. **Resize or rotation mid-walk.** After resizing the window or rotating a phone at a tree, the visitor is still at that tree. Test in Task 4 (e2e).
5. **Scrolling back.** The view never spins around; the direction changes smoothly everywhere along the path in both directions. Test in Task 1.

## File Structure

- Create `src/orchard/camera-path.ts`: the spline through station viewpoints, arc-length pacing, and gaze (pure).
- Create `src/orchard/walk-motion.ts`: the camera spring, gaze spring, and footstep bob (pure).
- Create `src/orchard/travel.ts`: the traveller (eased programmatic scroll) and rest drift (pure plus injected env).
- Create `src/orchard/breeze.ts`: the gust schedule, plus the gust strength mirror for tests and leaves (pure).
- Create `src/orchard/path-glow.ts`: distances along the ground trail and the walker's position on it (pure).
- Create `src/orchard/daydream.ts`: the idle daydream state and lean (pure).
- Modify:
  - `src/orchard/camera.ts`: add `stationPoses`; remove the orbit, `stepCamera`, `limitTurn` and fractional `stationPose`
  - `src/orchard/scene.ts`: wire the path, spring, gaze, traveller, rest drift, bob, glow and daydream; `STATION_VH = 100`; add `walkTo`
  - `src/orchard/walk-input.ts`: `stepFrom` replaces the pending logic
  - `src/orchard/window-bindings.ts`: touch start and end handlers
  - `src/orchard/materials.ts`: breeze GLSL chunk and uniforms, path glow define
  - `src/orchard/tree-view.ts`, `season-view.ts`, `sap-view.ts`: pass the breeze uniforms
  - `src/orchard/life.ts`: drive the breeze; autumn gust leaves
  - `src/orchard/capture.ts`: calm the breeze while rendering a PNG
  - `src/orchard/ground.ts`: the trail's `aAlong` attribute and glow
  - `src/orchard/weather.ts`, `weather-view.ts`, `extras.ts`: motes
  - `src/ui/stroll.ts`: walk with `walkTo` at strolling pace
  - `scripts/budgets.ts`: `JS_BUDGET`
  - `README.md`: Stroll and the touches
  - Tests next to each: `tests/unit/orchard/*.test.ts`, `tests/unit/ui/stroll.test.ts`, `tests/e2e/walk.spec.ts`, `tests/e2e/stroll.spec.ts`

---

### Task 1: Camera path along the stations

**Files:**
- Create: `src/orchard/camera-path.ts`
- Modify: `src/orchard/camera.ts` (add `stationPoses` after `stationPose`)
- Modify: `scripts/budgets.ts:1`
- Test: `tests/unit/orchard/camera-path.test.ts`

**Interfaces:**
- Consumes: `poseAt` (private, in `camera.ts`), `LOOK_HEIGHT`, `type Pose`, `type V3` from `camera.ts`; `type Station` from `spiral.ts`.
- Produces:
  - `stationPoses(stations: Station[], aspect: number): Pose[]` in `camera.ts`
  - `createCameraPath(stations: Station[], aspect: number): CameraPath`
  - `interface CameraPath { stationCount: number; positionAt(t: number): V3; poseAt(t: number): Pose; walking(t: number): boolean; segmentLength(k: number): number }`
  - `PATH_SAMPLES = 48`, `LOOK_AHEAD = 6`

- [ ] **Step 1: Raise the JavaScript budget**

In `scripts/budgets.ts` change line 1 to:

```ts
export const JS_BUDGET = 172 * 1024;
```

`tests/unit/scripts/budgets.test.ts` reads the constant, so it needs no change.

- [ ] **Step 2: Write the failing tests**

Create `tests/unit/orchard/camera-path.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { stationPoses, type V3 } from '../../../src/orchard/camera';
import { createCameraPath } from '../../../src/orchard/camera-path';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const ASPECT = 16 / 10;
const path = createCameraPath(layout.stations, ASPECT);
const last = layout.stations.length - 1;
const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const gazeAt = (t: number): V3 => {
  const pose = path.poseAt(t);
  return unit([pose.lookAt[0] - pose.position[0], pose.lookAt[1] - pose.position[1], pose.lookAt[2] - pose.position[2]]);
};
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

describe('camera path', () => {
  it('passes through every station viewpoint', () => {
    // #given
    const poses = stationPoses(layout.stations, ASPECT);

    // #then
    poses.forEach((pose, k) => expect(dist(path.positionAt(k), pose.position)).toBeLessThan(1e-6));
  });

  it('covers equal distances in equal steps between two trees', () => {
    // #when
    const steps = Array.from({ length: 20 }, (_, i) => dist(path.positionAt(2 + i / 20), path.positionAt(2 + (i + 1) / 20)));
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;

    // #then
    steps.forEach((s) => expect(Math.abs(s - mean) / mean).toBeLessThan(0.05));
  });

  it('never jumps between neighboring positions anywhere on the walk', () => {
    // #when
    let worst = 0;
    for (let t = 0; t < last; t += 0.001) worst = Math.max(worst, dist(path.positionAt(t), path.positionAt(t + 0.001)));

    // #then
    expect(worst).toBeLessThan(0.25);
  });

  it('turns the view smoothly everywhere, walking forward or back', () => {
    // #when
    let worst = 0;
    for (let t = 0; t < last; t += 0.002) worst = Math.max(worst, angle(gazeAt(t), gazeAt(t + 0.002)));

    // #then
    expect(worst).toBeLessThan(0.05);
  });

  it('looks straight at a tree when standing at its station', () => {
    // #given
    const pose = stationPoses(layout.stations, ASPECT)[3];
    const toTree = unit([pose.lookAt[0] - pose.position[0], pose.lookAt[1] - pose.position[1], pose.lookAt[2] - pose.position[2]]);

    // #then
    expect(angle(gazeAt(3), toTree)).toBeLessThan(1e-6);
  });

  it('looks along the path midway between two trees', () => {
    // #given
    const a = path.positionAt(2.49);
    const b = path.positionAt(2.51);
    const tangent = unit([b[0] - a[0], 0, b[2] - a[2]]);

    // #when
    const gaze = gazeAt(2.5);

    // #then
    expect(gaze[0] * tangent[0] + gaze[2] * tangent[2]).toBeGreaterThan(0.95);
  });

  it('starts the rise into the clearing gently', () => {
    // #given
    const k = last - 1;

    // #when
    const firstTenth = dist(path.positionAt(k), path.positionAt(k + 0.1));

    // #then
    expect(firstTenth).toBeLessThan(0.05 * path.segmentLength(k));
  });

  it('knows which stretches are walks between two trees', () => {
    // #then
    expect([path.walking(0.5), path.walking(2.5), path.walking(last - 0.5)]).toEqual([false, true, false]);
  });

  it('survives an orchard with no trees', () => {
    // #given
    const empty = createCameraPath(layoutSpiral([]).stations, ASPECT);

    // #when
    const poses = [0, 0.5, 1].map((t) => empty.poseAt(t));

    // #then
    poses.forEach((p) => expect([...p.position, ...p.lookAt].every(Number.isFinite)).toBe(true));
  });

  it('stays finite before the canvas has a size', () => {
    // #given
    const sizeless = createCameraPath(layout.stations, 0);

    // #when
    const pose = sizeless.poseAt(last - 0.3);

    // #then
    expect([...pose.position, ...pose.lookAt].every(Number.isFinite)).toBe(true);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/camera-path.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/camera-path'`.

- [ ] **Step 4: Add `stationPoses` to `camera.ts`**

Append after `stationPose` in `src/orchard/camera.ts`:

```ts
export function stationPoses(stations: Station[], aspect: number): Pose[] {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  return stations.map((station, k) => poseAt(station, k, k, safe, true));
}
```

- [ ] **Step 5: Implement `camera-path.ts`**

Create `src/orchard/camera-path.ts`:

```ts
import { LOOK_HEIGHT, stationPoses, type Pose, type V3 } from './camera';
import type { Station } from './spiral';

export const PATH_SAMPLES = 48;
export const LOOK_AHEAD = 6;
const GAZE_REACH = 10;

export interface CameraPath {
  stationCount: number;
  positionAt(t: number): V3;
  poseAt(t: number): Pose;
  walking(t: number): boolean;
  segmentLength(k: number): number;
}

interface Segment {
  samples: V3[];
  arc: number[];
  length: number;
  eased: boolean;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * u);
const distance = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const reflect = (p: V3, q: V3): V3 => [2 * p[0] - q[0], 2 * p[1] - q[1], 2 * p[2] - q[2]];
const knot = (a: V3, b: V3, t: number): number => t + Math.max(1e-4, Math.sqrt(distance(a, b)));
const between = (a: V3, b: V3, t0: number, t1: number, t: number): V3 => lerp(a, b, (t - t0) / (t1 - t0));

function centripetal(p0: V3, p1: V3, p2: V3, p3: V3, u: number): V3 {
  const t0 = 0;
  const t1 = knot(p0, p1, t0);
  const t2 = knot(p1, p2, t1);
  const t3 = knot(p2, p3, t2);
  const t = t1 + (t2 - t1) * u;
  const a1 = between(p0, p1, t0, t1, t);
  const a2 = between(p1, p2, t1, t2, t);
  const a3 = between(p2, p3, t2, t3, t);
  const b1 = between(a1, a2, t0, t2, t);
  const b2 = between(a2, a3, t1, t3, t);
  return between(b1, b2, t1, t2, t);
}

export function createCameraPath(stations: Station[], aspect: number): CameraPath {
  const poses = stationPoses(stations, aspect);
  const points = poses.map((p) => p.position);
  const n = points.length;
  const at = (i: number): V3 => {
    if (i < 0) return reflect(points[0], points[Math.min(1, n - 1)]);
    if (i >= n) return reflect(points[n - 1], points[Math.max(0, n - 2)]);
    return points[i];
  };
  const segments: Segment[] = Array.from({ length: Math.max(0, n - 1) }, (_, k) => {
    const samples: V3[] = [];
    const arc: number[] = [];
    for (let s = 0; s <= PATH_SAMPLES; s++) {
      const p = centripetal(at(k - 1), at(k), at(k + 1), at(k + 2), s / PATH_SAMPLES);
      arc.push(s === 0 ? 0 : arc[s - 1] + distance(samples[s - 1], p));
      samples.push(p);
    }
    return { samples, arc, length: arc[PATH_SAMPLES], eased: stations[k + 1]?.kind === 'clearing' };
  });

  const locate = (t: number): { k: number; u: number } => {
    const clamped = Number.isFinite(t) ? clamp(t, 0, Math.max(0, n - 1)) : 0;
    const k = Math.min(Math.floor(clamped), Math.max(0, n - 2));
    return { k, u: clamped - k };
  };

  const positionAt = (t: number): V3 => {
    if (n < 2) return points[0] ?? [0, 0, 0];
    const { k, u } = locate(t);
    const seg = segments[k];
    const target = (seg.eased ? easeInOut(u) : u) * seg.length;
    let lo = 0;
    let hi = PATH_SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (seg.arc[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = seg.arc[hi] - seg.arc[lo];
    return lerp(seg.samples[lo], seg.samples[hi], span > 0 ? (target - seg.arc[lo]) / span : 0);
  };

  const walking = (t: number): boolean => {
    if (n < 2) return false;
    const { k } = locate(t);
    return stations[k].kind === 'tree' && stations[k + 1].kind === 'tree';
  };

  const poseAt = (t: number): Pose => {
    if (n < 2) return poses[0] ?? { position: [0, 0, 0], lookAt: [0, 0, -1] };
    const { k, u } = locate(t);
    const position = positionAt(t);
    const base = lerp(poses[k].lookAt, poses[k + 1].lookAt, smoothstep(0, 1, u));
    let dir = normalize([base[0] - position[0], base[1] - position[1], base[2] - position[2]]);
    if (walking(t)) {
      const ahead = positionAt(k + u + LOOK_AHEAD / Math.max(segments[k].length, 1e-3));
      const reach = Math.hypot(ahead[0] - position[0], ahead[2] - position[2]);
      if (reach > 1e-3) {
        const aheadDir = normalize([ahead[0] - position[0], LOOK_HEIGHT - position[1], ahead[2] - position[2]]);
        const w = smoothstep(0.45, 0.1, Math.abs(k + u - Math.round(k + u)));
        dir = normalize(lerp(aheadDir, dir, w));
      }
    }
    return { position, lookAt: [position[0] + dir[0] * GAZE_REACH, position[1] + dir[1] * GAZE_REACH, position[2] + dir[2] * GAZE_REACH] };
  };

  return {
    stationCount: n,
    positionAt,
    poseAt,
    walking,
    segmentLength: (k: number): number => segments[k]?.length ?? 0,
  };
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/camera-path.test.ts`
Expected: PASS, 10 tests.

If "turns the view smoothly" fails near a station where the ahead point crosses into the next segment, check that `positionAt` clamps `t` (it does through `locate`). Don't loosen the 0.05 threshold.

- [ ] **Step 7: Full check and commit**

Run: `npm test && npx astro check`
Expected: all pass, 0 errors.

```bash
git add scripts/budgets.ts src/orchard/camera.ts src/orchard/camera-path.ts tests/unit/orchard/camera-path.test.ts
git commit -m "feat(walk): a camera path through every station, paced by distance and looking along the way"
```

---

### Task 2: Camera spring, gaze spring and footstep bob

**Files:**
- Create: `src/orchard/walk-motion.ts`
- Test: `tests/unit/orchard/walk-motion.test.ts`

**Interfaces:**
- Consumes: `type V3` from `camera.ts`.
- Produces:
  - `SPRING_RATE = 3.2`, `MAX_T_SPEED = 0.8`, `GAZE_RATE = 5`
  - `BOB_HEIGHT = 0.06`, `PHONE_BOB_HEIGHT = 0.04`, `BOB_ROLL_DEG = 0.3`, `STEP_LENGTH = 1.6`, `BOB_FULL_SPEED = 8`, `BOB_FADE_RATE = 6`
  - `interface WalkState { t: number; v: number }`
  - `stepWalk(s: WalkState, target: number, dt: number): WalkState`
  - `interface GazeState { dir: V3; v: V3 }`
  - `stepGaze(s: GazeState, wanted: V3, dt: number): GazeState`
  - `interface BobState { phase: number; amp: number }`
  - `stepBob(s: BobState, distance: number, dt: number, walking: boolean): BobState`
  - `bobOffset(s: BobState, height: number): { y: number; roll: number }`

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/orchard/walk-motion.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { V3 } from '../../../src/orchard/camera';
import {
  BOB_FULL_SPEED, bobOffset, MAX_T_SPEED, STEP_LENGTH, stepBob, stepGaze, stepWalk, type BobState, type WalkState,
} from '../../../src/orchard/walk-motion';

const FRAME = 1 / 60;
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

describe('camera spring', () => {
  it('settles on a held target without overshooting it', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let peak = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      s = stepWalk(s, 1, FRAME);
      peak = Math.max(peak, s.t);
    }

    // #then
    expect(Math.abs(s.t - 1)).toBeLessThan(1e-3);
    expect(peak).toBeLessThanOrEqual(1 + 1e-6);
  });

  it('changes speed gently when the target steps like mouse-wheel notches', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let target = 0;
    let worst = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      if (f % 7 === 0 && f < 56) target += 0.25;
      const before = s.v;
      s = stepWalk(s, target, FRAME);
      worst = Math.max(worst, Math.abs(s.v - before));
    }

    // #then
    expect(worst).toBeLessThan(0.1);
  });

  it('never walks faster than the cap, however far the target', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let fastest = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      s = stepWalk(s, 8, FRAME);
      fastest = Math.max(fastest, Math.abs(s.v));
    }

    // #then
    expect(fastest).toBeLessThanOrEqual(MAX_T_SPEED);
  });

  it('stays finite and does not overshoot through a long frame', () => {
    // #when
    const s = stepWalk({ t: 0, v: 0 }, 1, 0.1);

    // #then
    expect(Number.isFinite(s.t) && s.t <= 1).toBe(true);
  });
});

describe('gaze spring', () => {
  it('turns toward a new direction steadily and settles there', () => {
    // #given
    let s = { dir: [0, 0, -1] as V3, v: [0, 0, 0] as V3 };
    const wanted: V3 = [1, 0, 0];
    const angles: number[] = [];

    // #when
    for (let f = 0; f < 180; f++) {
      s = stepGaze(s, wanted, FRAME);
      angles.push(angle(s.dir, wanted));
    }

    // #then
    expect(angles.at(-1)).toBeLessThan(0.01);
    expect(angles.every((a, i) => i === 0 || a <= angles[i - 1] + 1e-9)).toBe(true);
  });
});

describe('footstep bob', () => {
  const walk = (s: BobState, speed: number, frames: number, walking = true): BobState => {
    let next = s;
    for (let f = 0; f < frames; f++) next = stepBob(next, speed * FRAME, FRAME, walking);
    return next;
  };

  it('is still while standing', () => {
    // #when
    const s = walk({ phase: 0, amp: 0 }, 0, 60);

    // #then
    expect(bobOffset(s, 0.06)).toEqual({ y: 0, roll: 0 });
  });

  it('grows with walking speed', () => {
    // #when
    const brisk = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED, 60);
    const gentle = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED / 2, 60);

    // #then
    expect(brisk.amp).toBeGreaterThan(0.9);
    expect(gentle.amp).toBeGreaterThan(0.4);
    expect(gentle.amp).toBeLessThan(0.6);
  });

  it('fades out within half a second of stopping', () => {
    // #when
    const s = walk({ phase: 0, amp: 1 }, 0, 30);

    // #then
    expect(s.amp).toBeLessThan(0.06);
  });

  it('takes one bob per stride', () => {
    // #when
    const s = stepBob({ phase: 0, amp: 1 }, STEP_LENGTH, 1, true);

    // #then
    expect(s.phase).toBeCloseTo(2 * Math.PI);
  });

  it('does not bob off the stretches between trees', () => {
    // #when
    const s = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED, 60, false);

    // #then
    expect(s.amp).toBe(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/walk-motion.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/walk-motion'`.

- [ ] **Step 3: Implement `walk-motion.ts`**

Create `src/orchard/walk-motion.ts`:

```ts
import type { V3 } from './camera';

export const SPRING_RATE = 3.2;
export const MAX_T_SPEED = 0.8;
export const GAZE_RATE = 5;
export const BOB_HEIGHT = 0.06;
export const PHONE_BOB_HEIGHT = 0.04;
export const BOB_ROLL_DEG = 0.3;
export const STEP_LENGTH = 1.6;
export const BOB_FULL_SPEED = 8;
export const BOB_FADE_RATE = 6;
const SUBSTEP = 1 / 120;
const RAD = Math.PI / 180;

export interface WalkState {
  t: number;
  v: number;
}

export interface GazeState {
  dir: V3;
  v: V3;
}

export interface BobState {
  phase: number;
  amp: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function stepWalk(s: WalkState, target: number, dt: number): WalkState {
  let { t, v } = s;
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const a = SPRING_RATE * SPRING_RATE * (target - t) - 2 * SPRING_RATE * v;
    v = clamp(v + a * h, -MAX_T_SPEED, MAX_T_SPEED);
    t += v * h;
  }
  return { t, v };
}

export function stepGaze(s: GazeState, wanted: V3, dt: number): GazeState {
  const dir: V3 = [...s.dir];
  const v: V3 = [...s.v];
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (let c = 0; c < 3; c++) {
      v[c] += (GAZE_RATE * GAZE_RATE * (wanted[c] - dir[c]) - 2 * GAZE_RATE * v[c]) * h;
      dir[c] += v[c] * h;
    }
  }
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  return { dir: [dir[0] / l, dir[1] / l, dir[2] / l], v };
}

export function stepBob(s: BobState, distance: number, dt: number, walking: boolean): BobState {
  const speed = dt > 0 ? distance / dt : 0;
  const goal = walking ? Math.min(1, speed / BOB_FULL_SPEED) : 0;
  const k = 1 - Math.exp(-dt * BOB_FADE_RATE);
  const eased = s.amp + (goal - s.amp) * k;
  return { phase: s.phase + (distance / STEP_LENGTH) * 2 * Math.PI, amp: goal === 0 && eased < 1e-4 ? 0 : eased };
}

export function bobOffset(s: BobState, height: number): { y: number; roll: number } {
  if (s.amp === 0) return { y: 0, roll: 0 };
  return { y: s.amp * height * Math.sin(s.phase), roll: s.amp * BOB_ROLL_DEG * RAD * Math.sin(s.phase / 2) };
}
```

Once `goal` is 0 and the bob has faded below 1e-4, `amp` snaps to exactly 0. That keeps `bobOffset` returning exact zeros at rest.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/walk-motion.test.ts`
Expected: PASS, 10 tests.

- [ ] **Step 5: Full check and commit**

Run: `npm test && npx astro check`
Expected: all pass, 0 errors.

```bash
git add src/orchard/walk-motion.ts tests/unit/orchard/walk-motion.test.ts
git commit -m "feat(walk): a critically damped camera spring with a walking-pace cap, a gaze spring and a footstep bob"
```

---

### Task 3: Traveller and rest drift

**Files:**
- Create: `src/orchard/travel.ts`
- Test: `tests/unit/orchard/travel.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `PER_STATION_MS = 1400`, `MIN_TRAVEL_MS = 900`, `MAX_TRAVEL_MS = 4000`, `REST_DELAY_MS = 450`, `REST_MIN_GAP = 0.02`
  - `travelDuration(gap: number): number`
  - `interface TravelEnv { now(): number; raf(cb: (now: number) => void): number; caf(id: number): void; scrollY(): number; scrollTo(top: number): void }`
  - `interface Traveller { go(top: number, station: number, durationMs: number): Promise<boolean>; cancel(): void; running(): boolean; station(): number | null; noticeScroll(): void }`
  - `createTraveller(env: TravelEnv): Traveller`
  - `interface RestInput { now: number; lastUserAt: number; touching: boolean; travelling: boolean; dialogOpen: boolean; target: number }`
  - `restStation(i: RestInput): number | null`

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/orchard/travel.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  createTraveller, MAX_TRAVEL_MS, MIN_TRAVEL_MS, PER_STATION_MS, REST_DELAY_MS, restStation, travelDuration, type RestInput,
} from '../../../src/orchard/travel';

function fakeEnv() {
  let now = 0;
  let y = 0;
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  return {
    env: {
      now: (): number => now,
      raf: (cb: (now: number) => void): number => {
        frames.set(next, cb);
        return next++;
      },
      caf: (id: number): void => void frames.delete(id),
      scrollY: (): number => y,
      scrollTo: (top: number): void => {
        y = Math.round(top);
      },
    },
    advance(ms: number): void {
      now += ms;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((cb) => cb(now));
    },
    setY(value: number): void {
      y = value;
    },
    y: (): number => y,
  };
}

const flush = (): Promise<void> => Promise.resolve();

describe('travelDuration', () => {
  it('takes longer for longer trips, within limits', () => {
    // #then
    expect([travelDuration(0.1), travelDuration(1), travelDuration(9)]).toEqual([MIN_TRAVEL_MS, PER_STATION_MS, MAX_TRAVEL_MS]);
  });
});

describe('traveller', () => {
  it('starts slowly and lands exactly on the target', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);

    // #when
    f.advance(16);
    const early = f.y();
    for (let i = 0; i < 70; i++) f.advance(16);
    await flush();

    // #then
    expect(early).toBeLessThan(20);
    expect(f.y()).toBe(1000);
    expect(arrived).toBe(true);
  });

  it('cancels when the page scrolls somewhere it did not put it', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);
    f.advance(16);

    // #when
    f.setY(500);
    traveller.noticeScroll();
    await flush();

    // #then
    expect(arrived).toBe(false);
    expect(traveller.running()).toBe(false);
  });

  it('keeps going through the scroll events it causes itself', () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    traveller.go(1000, 2, 1000).catch(() => undefined);
    f.advance(16);

    // #when
    traveller.noticeScroll();

    // #then
    expect(traveller.running()).toBe(true);
  });

  it('hands over to a new trip, ending the old one as not arrived', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let first: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (first = a)).catch(() => undefined);
    f.advance(16);

    // #when
    traveller.go(0, 0, 1000).catch(() => undefined);
    await flush();

    // #then
    expect(first).toBe(false);
    expect(traveller.station()).toBe(0);
  });

  it('lands exactly on the target when the tab was hidden past the end of the trip', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1400).then((a) => (arrived = a)).catch(() => undefined);
    f.advance(16);

    // #when
    f.advance(5000);
    await flush();

    // #then
    expect(f.y()).toBe(1000);
    expect(arrived).toBe(true);
  });

  it('stops writing scroll positions once cancelled', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    traveller.go(1000, 2, 1000).catch(() => undefined);
    f.advance(16);
    const at = f.y();

    // #when
    traveller.cancel();
    f.advance(500);
    await flush();

    // #then
    expect(f.y()).toBe(at);
    expect(traveller.station()).toBeNull();
  });
});

describe('restStation', () => {
  const quiet: RestInput = { now: 1000, lastUserAt: 1000 - REST_DELAY_MS, touching: false, travelling: false, dialogOpen: false, target: 2.3 };

  it('drifts to the nearest station once the scroll has been quiet long enough', () => {
    // #then
    expect(restStation(quiet)).toBe(2);
  });

  it('waits while momentum scrolling is still arriving', () => {
    // #then
    expect(restStation({ ...quiet, lastUserAt: quiet.now - REST_DELAY_MS + 1 })).toBeNull();
  });

  it('never drifts while a finger is down, a trip is running or a dialog is open', () => {
    // #then
    expect([
      restStation({ ...quiet, touching: true }),
      restStation({ ...quiet, travelling: true }),
      restStation({ ...quiet, dialogOpen: true }),
    ]).toEqual([null, null, null]);
  });

  it('leaves the camera alone when it already stands at a station', () => {
    // #then
    expect(restStation({ ...quiet, target: 2.01 })).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/travel.test.ts`
Expected: FAIL with `Cannot find module '../../../src/orchard/travel'`.

- [ ] **Step 3: Implement `travel.ts`**

Create `src/orchard/travel.ts`:

```ts
export const PER_STATION_MS = 1400;
export const MIN_TRAVEL_MS = 900;
export const MAX_TRAVEL_MS = 4000;
export const REST_DELAY_MS = 450;
export const REST_MIN_GAP = 0.02;
const OWN_SCROLL_SLACK = 2;

export interface TravelEnv {
  now(): number;
  raf(cb: (now: number) => void): number;
  caf(id: number): void;
  scrollY(): number;
  scrollTo(top: number): void;
}

export interface Traveller {
  go(top: number, station: number, durationMs: number): Promise<boolean>;
  cancel(): void;
  running(): boolean;
  station(): number | null;
  noticeScroll(): void;
}

export interface RestInput {
  now: number;
  lastUserAt: number;
  touching: boolean;
  travelling: boolean;
  dialogOpen: boolean;
  target: number;
}

interface Trip {
  from: number;
  to: number;
  start: number;
  duration: number;
  station: number;
  written: number;
  resolve: (arrived: boolean) => void;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);

export function travelDuration(gap: number): number {
  return clamp(gap * PER_STATION_MS, MIN_TRAVEL_MS, MAX_TRAVEL_MS);
}

export function createTraveller(env: TravelEnv): Traveller {
  let trip: Trip | null = null;
  let frame: number | null = null;

  const finish = (arrived: boolean): void => {
    if (!trip) return;
    const { resolve } = trip;
    trip = null;
    if (frame !== null) env.caf(frame);
    frame = null;
    resolve(arrived);
  };

  const tick = (now: number): void => {
    frame = null;
    if (!trip) return;
    const p = clamp((now - trip.start) / trip.duration, 0, 1);
    env.scrollTo(trip.from + (trip.to - trip.from) * easeInOut(p));
    trip.written = env.scrollY();
    if (p >= 1) finish(true);
    else frame = env.raf(tick);
  };

  return {
    go(top: number, station: number, durationMs: number): Promise<boolean> {
      finish(false);
      return new Promise<boolean>((resolve) => {
        const from = env.scrollY();
        trip = { from, to: top, start: env.now(), duration: Math.max(1, durationMs), station, written: from, resolve };
        frame = env.raf(tick);
      });
    },
    cancel: (): void => finish(false),
    running: (): boolean => trip !== null,
    station: (): number | null => trip?.station ?? null,
    noticeScroll(): void {
      if (trip && Math.abs(env.scrollY() - trip.written) > OWN_SCROLL_SLACK) finish(false);
    },
  };
}

export function restStation(i: RestInput): number | null {
  if (i.touching || i.travelling || i.dialogOpen) return null;
  if (i.now - i.lastUserAt < REST_DELAY_MS) return null;
  const nearest = Math.round(i.target);
  return Math.abs(i.target - nearest) < REST_MIN_GAP ? null : nearest;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/travel.test.ts`
Expected: PASS, 11 tests.

- [ ] **Step 5: Full check and commit**

Run: `npm test && npx astro check`
Expected: all pass, 0 errors.

```bash
git add src/orchard/travel.ts tests/unit/orchard/travel.test.ts
git commit -m "feat(walk): one traveller for programmatic scrolls, and rest drift to the nearest station"
```

---

### Task 4: Wire the smooth walk into the scene

**Files:**
- Modify: `src/orchard/scene.ts` (imports, constants, state, `gotoStation`, `reportStation`, `frame`, `resize`, bindings, handle)
- Modify: `src/orchard/camera.ts` (remove the orbit, `stepCamera`, `CameraState`, `limitTurn`, `turnAway`, `ORBIT_DEG`, fractional `stationPose`, `blendPolar`, `spiralCenter`, `lerp3`, `smooth`)
- Modify: `src/orchard/walk-input.ts` (`stepFrom` replaces `nextTarget`, `followPending`, `wheelMovesWalk`, `PendingTarget`, `PENDING_STALL_MS`)
- Modify: `src/orchard/window-bindings.ts` (`touchStart`, `touchEnd`)
- Test:
  - `tests/unit/orchard/camera.test.ts`
  - `tests/unit/orchard/walk-input.test.ts`
  - `tests/unit/orchard/window-bindings.test.ts`
  - `tests/unit/orchard/markers-view.test.ts`
  - `tests/e2e/walk.spec.ts`

**Interfaces:**
- Consumes: `createCameraPath`, `CameraPath` (Task 1); `stepWalk`, `stepGaze`, `WalkState`, `GazeState` (Task 2); `createTraveller`, `travelDuration`, `restStation` (Task 3).
- Produces:
  - `OrchardHandle.walkTo(station: number, durationMs: number): Promise<boolean>`: resolves `true` when the travel lands and `false` when it is cancelled. It never rejects.
  - `stepFrom(from: number, step: WalkStep, walk: Walk): number` in `walk-input.ts`
  - `WindowHandlers.touchStart(): void` and `WindowHandlers.touchEnd(): void`
  - Inside `scene.ts`, the camera state stays named `cam` (now a `WalkState`), the path `path: CameraPath`, the traveller `traveller`, and `lastUserAt: number`. Tasks 6, 8 and 10 add to the frame loop next to these.

- [ ] **Step 1: Replace the pending-target unit tests with `stepFrom` tests**

Replace the whole of `tests/unit/orchard/walk-input.test.ts` with:

```ts
import { describe, expect, it } from 'vitest';
import { walkFrom } from '../../../src/orchard/walk';
import { stepFrom, walkStep } from '../../../src/orchard/walk-input';

const walk = walkFrom([0, 1, 2], 3);

describe('walkStep', () => {
  it('maps arrows, Home and End to steps and ignores other keys', () => {
    // #then
    expect(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'a'].map(walkStep)).toEqual([1, 1, -1, -1, 'first', 'last', null]);
  });
});

describe('stepFrom', () => {
  it('steps one station forward or back from where it starts', () => {
    // #then
    expect([stepFrom(2, 1, walk), stepFrom(2, -1, walk)]).toEqual([3, 1]);
  });

  it('jumps to the opening or the clearing for Home and End', () => {
    // #then
    expect([stepFrom(2, 'first', walk), stepFrom(2, 'last', walk)]).toEqual([0, 4]);
  });

  it('stays inside the walk at either end', () => {
    // #then
    expect([stepFrom(0, -1, walk), stepFrom(4, 1, walk)]).toEqual([0, 4]);
  });
});
```

Check the existing `walkStep` describe block in the old file first. If it asserted a different mapping, keep the old block verbatim instead of the one above.

- [ ] **Step 2: Write the window-bindings test for touches**

Add to `tests/unit/orchard/window-bindings.test.ts`, inside its existing `describe` for `bindWindow`, and reuse its harness. Read the file first and follow how it builds `h` and dispatches events:

```ts
  it('reports a finger landing and lifting', () => {
    // #given
    const calls: string[] = [];
    const target = new EventTarget();
    bindWindow(target, new AbortController().signal, {
      ...noopHandlers(),
      touchStart: () => calls.push('start'),
      touchEnd: () => calls.push('end'),
    });

    // #when
    target.dispatchEvent(new Event('touchstart'));
    target.dispatchEvent(new Event('touchend'));
    target.dispatchEvent(new Event('touchcancel'));

    // #then
    expect(calls).toEqual(['start', 'end', 'end']);
  });
```

If the file has no `noopHandlers` helper, add one at its top that returns every `WindowHandlers` member as a no-op. That includes `touchStart` and `touchEnd`, and keeps `interrupt` as the pointer-down handler.

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/walk-input.test.ts tests/unit/orchard/window-bindings.test.ts`
Expected: FAIL, because `stepFrom` and the `touchStart`/`touchEnd` members don't exist.

- [ ] **Step 4: Implement `stepFrom` and the touch bindings**

Replace `src/orchard/walk-input.ts` with:

```ts
import type { Walk } from './walk';

export type WalkStep = 1 | -1 | 'first' | 'last';

export function walkStep(key: string): WalkStep | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
  if (key === 'Home') return 'first';
  return key === 'End' ? 'last' : null;
}

export function stepFrom(from: number, step: WalkStep, walk: Walk): number {
  const last = walk.stationCount - 1;
  if (step === 'first') return 0;
  if (step === 'last') return last;
  return Math.min(last, Math.max(0, from + step));
}
```

In `src/orchard/window-bindings.ts`:
- Add `touchStart(): void;` and `touchEnd(): void;` to `WindowHandlers`.
- Replace the `touchstart` line with these three:

```ts
  win.addEventListener('touchstart', () => h.touchStart(), early);
  win.addEventListener('touchend', () => h.touchEnd(), { passive: true, signal });
  win.addEventListener('touchcancel', () => h.touchEnd(), { passive: true, signal });
```

- [ ] **Step 5: Trim `camera.ts` and port its tests**

In `src/orchard/camera.ts`:
- Delete `ORBIT_DEG`, `CameraState`, `stepCamera`, `limitTurn`, `turnAway`, `blendPolar`, `spiralCenter`, `lerp3`, `smooth`, and the fractional `stationPose`.
- In `poseAt`, delete the `t` parameter and the orbit: the tree branch becomes `return treePose(station.tree, station.outward, 0, scale);`, and the signature becomes `function poseAt(station: Station, aspect: number): Pose`.
- `stationPoses` becomes `return stations.map((station) => poseAt(station, safe));`.
- Keep `clamp`, `clampTarget`, `stepSway`, `scrollForIndex`, `indexForScroll`, `distanceScaleFor`, `directionOf`, `leanDirection`, `pointerLean`, and the constants still in use. `XZ` stays imported only if it's still used; remove it otherwise.

In `tests/unit/orchard/camera.test.ts`:
- Delete the tests for orbiting, never jumping between neighbors, reduced-motion snapping, the one-tree walk, the spiral-center blend, and the four `limitTurn` tests.
- Delete `eases toward the target without overshooting`. Task 2 covers that now.
- Port the remaining `stationPose(k, …)` calls to `stationPoses(stations, aspect)[k]`:
  - stands outside a tree
  - opens with the first tree right of center
  - frames every tree from the clearing
  - stays finite at the clearing before the canvas has a size (aspect `0`)
  - survives an orchard with no trees
- Update the import line accordingly.

In `tests/unit/orchard/markers-view.test.ts`, replace

```ts
    const pose = stationPose(walkIndex + 1, layout.stations, { aspect: 1.6, reducedMotion: true });
```

with

```ts
    const pose = stationPoses(layout.stations, 1.6)[walkIndex + 1];
```

and import `stationPoses` instead of `stationPose`.

- [ ] **Step 6: Rewire `scene.ts`**

Make these edits in `src/orchard/scene.ts`.

**1. Imports.** Replace the `./camera` and `./walk-input` imports with these, and add the three new modules:

```ts
import { directionOf, indexForScroll, leanDirection, pointerLean, scrollForIndex, stepSway, type V3 } from './camera';
import { createCameraPath } from './camera-path';
import { createTraveller, restStation, travelDuration } from './travel';
import { stepFrom, walkStep } from './walk-input';
import { stepGaze, stepWalk, type GazeState, type WalkState } from './walk-motion';
```

Drop `type V3` from the camera import if it ends up unused.

**2. Constants.** Set `const STATION_VH = 100;` and delete `MAX_TURN_PER_SEC`.

**3. `OrchardHandle`.** Add after `gotoStation`:

```ts
  walkTo(station: number, durationMs: number): Promise<boolean>;
```

**4. State.** Replace `let cam: CameraState = …` and `let heading: V3 | null = null;` with:

```ts
  let path = createCameraPath(layout.stations, camera.aspect);
  let cam: WalkState = { t: currentTarget(), v: 0 };
  let gaze: GazeState | null = null;
  let lastUserAt = Number.NEGATIVE_INFINITY;
  let touching = false;
  const traveller = createTraveller({
    now: () => performance.now(),
    raf: (cb) => requestAnimationFrame(cb),
    caf: (id) => cancelAnimationFrame(id),
    scrollY: () => window.scrollY,
    scrollTo: (top) => window.scrollTo({ top, behavior: 'instant' }),
  });
```

Delete `let pending: PendingTarget | null = null;`.

**5. Travel functions.** Replace the whole `gotoStation` function with:

```ts
  const scrollTopFor = (s: number): number => scrollForIndex(s, walk.stationCount, trackTop(), track.offsetHeight, window.innerHeight);
  const travelTo = (station: number, instant: boolean, durationMs?: number): Promise<boolean> => {
    const s = Math.min(walk.stationCount - 1, Math.max(0, Math.round(station)));
    requestRender();
    if (instant || reducedMotion) {
      traveller.cancel();
      if (instant) snapNext = true;
      window.scrollTo({ top: scrollTopFor(s), behavior: 'instant' });
      return Promise.resolve(true);
    }
    return traveller.go(scrollTopFor(s), s, durationMs ?? travelDuration(Math.abs(currentTarget() - s)));
  };
  const gotoStation = (station: number, instant = false): void => {
    travelTo(station, instant).catch((err: unknown) => console.warn('orchurate: the walk could not travel', err));
  };
  const walkTo = (station: number, durationMs: number): Promise<boolean> => travelTo(station, false, durationMs);
```

**6. `reportStation`.** Delete the line `if (station === pending?.station) pending = null;`.

**7. `frame`.** Replace the block from `const target = currentTarget();` through `camera.lookAt(...)` with:

```ts
    const target = currentTarget();
    cam = reducedMotion || snapNext ? { t: target, v: 0 } : stepWalk(cam, target, dt);
    swayAmplitude = reducedMotion ? 0 : stepSway(swayAmplitude, now - lastInput > IDLE_MS, dt);
    const sway = swayAmplitude * Math.sin((now / 1000) * 0.15);
    const k = 1 - Math.exp(-dt * LEAN_RATE);
    lean.yaw += (leanTarget.yaw - lean.yaw) * k;
    lean.pitch += (leanTarget.pitch - lean.pitch) * k;

    const pose = path.poseAt(reducedMotion ? Math.round(cam.t) : cam.t);
    const wanted = directionOf(pose.position, pose.lookAt);
    gaze = reducedMotion || snapNext || gaze === null ? { dir: wanted, v: [0, 0, 0] } : stepGaze(gaze, wanted, dt);
    snapNext = false;
    const look = leanDirection(gaze.dir, lean.yaw + sway * SWAY_YAW, lean.pitch);
    camera.position.set(...pose.position);
    camera.lookAt(pose.position[0] + look[0], pose.position[1] + look[1], pose.position[2] + look[2]);
    if (!reducedMotion) {
      const rest = restStation({
        now, lastUserAt, touching, travelling: traveller.running(), dialogOpen: document.querySelector('dialog[open]') !== null, target,
      });
      if (rest !== null) gotoStation(rest);
    }
```

**8. `resize`.** After `camera.updateProjectionMatrix();` add:

```ts
    path = createCameraPath(layout.stations, camera.aspect);
```

**9. `bindWindow`.** Replace the `scroll`, `wheel`, `interrupt` and `keydown` members, and add the touch members:

```ts
    scroll: () => {
      markInput();
      traveller.noticeScroll();
      if (!traveller.running()) lastUserAt = performance.now();
    },
    wheel: (e) => {
      if (e.ctrlKey) return;
      traveller.cancel();
      lastUserAt = performance.now();
    },
    interrupt: () => {
      traveller.cancel();
    },
    touchStart: () => {
      touching = true;
      traveller.cancel();
    },
    touchEnd: () => {
      touching = false;
      lastUserAt = performance.now();
    },
    keydown: (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (document.querySelector('dialog[open]') || isTyping(e.target)) return;
      const rect = track.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      const step = walkStep(e.key);
      if (step === null) return;
      e.preventDefault();
      markInput();
      gotoStation(stepFrom(traveller.station() ?? lastStation ?? nearestStation(cam.t, walk), step, walk));
    },
```

**10. Returned handle.** Add `walkTo,` after `gotoStation,`. Make `dispose` call `traveller.cancel();` before `teardown.abort();`.

**11. Leftovers.** Delete any leftover references to `heading`, `pending`, `followPending`, `nextTarget`, `wheelMovesWalk`, `stationPose`, `stepCamera`, `limitTurn`.

- [ ] **Step 7: Unit tests and type check**

Run: `npm test && npx astro check`
Expected: all pass, 0 errors.

`tests/unit/ui/stroll.test.ts` still passes, because Stroll still calls `gotoStation` until Task 5. `tests/unit/orchard/grow-view.test.ts` fakes `gotoStation` and needs no change.

- [ ] **Step 8: Rewrite the pending-target browser tests**

In `tests/e2e/walk.spec.ts`, delete these three tests:
- `scrolling back before a key press lands does not skip a station`
- `a key press after scrolling away from the pending target ignores that target`
- `a key press after the scroll stalls short of the pending target steps from the held station`

Add these, together with the `walkFraction` helper:

```ts
const walkFraction = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const track = document.getElementById('orchard-track')!;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const travel = track.offsetHeight - window.innerHeight;
    const count = document.querySelectorAll('#trail button[data-station]').length + 1;
    return ((window.scrollY - top) / travel) * (count - 1);
  });

test('scrolling away during a key walk cancels it, and the next key steps from the held station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // #when
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(1_000);
  await expect(page.locator('body')).toHaveAttribute('data-station', '0');
  await page.keyboard.press('ArrowRight');

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 10_000 });
  await page.waitForTimeout(1_500);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
});

test('a scroll left between two trees drifts to the nearer one', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
  const stationOneY = await page.evaluate(() => window.scrollY);
  const stationTwoY = await page.evaluate(() => {
    const track = document.getElementById('orchard-track')!;
    const count = document.querySelectorAll('#trail button[data-station]').length + 1;
    const top = track.getBoundingClientRect().top + window.scrollY;
    return top + (2 / (count - 1)) * (track.offsetHeight - window.innerHeight);
  });

  // #when
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.round(stationOneY + (stationTwoY - stationOneY) * 0.3));

  // #then
  await expect.poll(() => walkFraction(page), { timeout: 6_000 }).toBeCloseTo(1, 1);
  await expect(page.locator('body')).toHaveAttribute('data-station', '1');
});

test('a burst of mouse-wheel notches comes to rest at a station', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.mouse.move(400, 300);

  // #when
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(120);
  }

  // #then
  await expect
    .poll(async () => {
      const f = await walkFraction(page);
      return Math.abs(f - Math.round(f));
    }, { timeout: 8_000 })
    .toBeLessThan(0.02);
});

test('resizing the window at a tree keeps the visitor at that tree', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 3, instant: true } })));
  await expect(page.locator('body')).toHaveAttribute('data-station', '3');

  // #when
  await page.setViewportSize({ width: 700, height: 1000 });
  await page.waitForTimeout(2_000);

  // #then
  await expect(page.locator('body')).toHaveAttribute('data-station', '3');
});
```

Make sure `Page` is imported from `@playwright/test` in this file.

**Resize test (Review Focus 4):** the track height is in `vh`, so its pixel height changes on resize while `scrollY` stays put, and the station fraction shifts. If this test fails, add the following to the `resize` handler in `scene.ts`, before `requestRender()`, and re-run:

```ts
    if (lastStation !== null && !traveller.running()) window.scrollTo({ top: scrollTopFor(lastStation), behavior: 'instant' });
```

`scrollTopFor` is declared above `resize`. If it isn't, move `resize` below it.

- [ ] **Step 9: Build and run the walk-related browser tests**

Run:

```bash
npm run build && npx playwright test tests/e2e/walk.spec.ts tests/e2e/caption.spec.ts tests/e2e/review-fixes.spec.ts tests/e2e/panels.spec.ts
```

Expected: all pass.

A test that previously relied on the 45 vh spacing or on browser smooth scrolling may now time out. Raise its `timeout` to at most 10 s, or switch it to `orchard:goto` with `instant: true` when the test is not about walking. Never loosen a station assertion.

- [ ] **Step 10: Full browser suite, size and commit**

Run:

```bash
npm run capture:og && npm run check:size && npm run test:e2e
```

Expected:
- size budgets OK
- e2e all passed (1 skipped as before)
- the nursery draw-call test still ≤ 40

```bash
git add -A src/orchard tests/unit/orchard tests/e2e/walk.spec.ts
git commit -m "feat(walk): the camera rides a spring along the station path, every trip uses one eased traveller, and a quiet scroll drifts to the nearest tree"
```

Run `git status` first and add only the files listed for this task, plus any e2e files you had to adjust in Step 9.

---

### Task 5: Stroll at walking pace

**Files:**
- Modify: `src/ui/stroll.ts`
- Modify: `README.md:18`
- Test: `tests/unit/ui/stroll.test.ts`, `tests/e2e/stroll.spec.ts`

**Interfaces:**
- Consumes: `OrchardHandle.walkTo(station: number, durationMs: number): Promise<boolean>` (Task 4).
- Produces: `STROLL_WALK_MS = 7000` exported from `stroll.ts`. `STROLL_ARRIVAL_GRACE_MS` is deleted.

- [ ] **Step 1: Update the unit test harness and replace the arrival tests**

In `tests/unit/ui/stroll.test.ts`:

**1. Imports.** Change the import to:

```ts
import { STROLL_DWELL_MS, STROLL_WALK_MS, initStroll, strollNext } from '../../../src/ui/stroll';
```

**2. Harness walks.** In `createStrollHarness`, next to `const gotos: number[] = [];`, add:

```ts
  const walks: Array<{ station: number; ms: number; land(arrived: boolean): void }> = [];
```

and add this member to `handle`:

```ts
    walkTo: (station: number, ms: number): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        walks.push({
          station,
          ms,
          land: (arrived: boolean): void => {
            if (arrived) current = station;
            resolve(arrived);
          },
        });
      }),
```

Return `walks` from the harness, and delete the `arriveAt` member.

**3. Arrival tests.** Delete these five tests:
- `starts the dwell when the travel arrives, not when it begins`
- `ignores an arrival at a station it is not travelling to`
- `runs one dwell chain after an early arrival, a stop and a quick restart`
- `starts the dwell anyway when the arrival never comes`
- `picks up again from the current station when the tab becomes visible`

Add these in their place:

```ts
  it('walks to the next tree at strolling pace after the opening dwell', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();

    // #when
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #then
    expect(h.walks.map((w) => [w.station, w.ms])).toEqual([[1, STROLL_WALK_MS]]);
  });

  it('starts the dwell when the walk lands, not when it begins', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    vi.advanceTimersByTime(STROLL_WALK_MS);
    const beforeLanding = h.walks.length;
    h.walks[0].land(true);
    await h.settle();
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree - 1);
    const justBeforeDwellEnds = h.walks.length;
    vi.advanceTimersByTime(1);

    // #then
    expect([beforeLanding, justBeforeDwellEnds, h.walks.length]).toEqual([1, 1, 2]);
    expect(h.walks[1].station).toBe(2);
  });

  it('stops when the walk is cut short', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    h.walks[0].land(false);
    await h.settle();

    // #then
    expect(isOn(h)).toBe(false);
  });

  it('starts no second chain when a walk from before a stop and restart lands late', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);
    h.click();
    h.click();

    // #when
    h.walks[0].land(true);
    await h.settle();
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree);

    // #then
    expect(h.walks.map((w) => w.station)).toEqual([1, 2]);
  });

  it('loops from the clearing to the opening in one jump and dwells there', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.setStation(4);
    h.click();

    // #when
    vi.advanceTimersByTime(STROLL_DWELL_MS.clearing);

    // #then
    expect(h.gotos).toEqual([0]);
    expect(h.walks).toHaveLength(0);
  });

  it('picks up again from the current station when the tab becomes visible', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    h.setHidden(true);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening * 3);
    expect(h.walks).toHaveLength(0);

    // #when
    h.setHidden(false);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #then
    expect(h.walks.map((w) => w.station)).toEqual([1]);
  });
```

**4. Station setter.** Add a `setStation` member to the harness return: `setStation: (station: number): void => { current = station; },`.

**5. Other tests.** The `stop` tests that use `h.gotos` before the first walk stay unchanged.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/ui/stroll.test.ts`
Expected: FAIL, because `STROLL_WALK_MS` is not exported and no walks are recorded.

- [ ] **Step 3: Implement the walking Stroll**

In `src/ui/stroll.ts`:

**1. Constants.** Replace `export const STROLL_ARRIVAL_GRACE_MS = 4000;` with `export const STROLL_WALK_MS = 7000;`.

**2. State.** Delete `watchdog`, `clearWatchdog`, `awaiting`, `arrive`, and the `orchard:station` listener. Add `let walkId = 0;`.

**3. `clear`.**

```ts
  const clear = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
  };
```

**4. `stop`.** Remove `awaiting = null;`, and add `walkId += 1;` before `clear();`.

**5. `step`.**

```ts
  const step = (): void => {
    timer = null;
    if (!on) return;
    if (doc.querySelector('dialog[open]')) {
      stop();
      return;
    }
    const next = strollNext(handle.currentStation().station, handle.walk.stationCount);
    if (next.loop) {
      restartStationFade(canvas);
      handle.gotoStation(next.station, true);
      schedule(next.station);
      return;
    }
    const mine = ++walkId;
    handle
      .walkTo(next.station, STROLL_WALK_MS)
      .then((arrived) => {
        if (!on || mine !== walkId) return;
        if (arrived) schedule(next.station);
        else stop();
      })
      .catch((err: unknown) => console.warn('orchurate: Stroll could not walk on', err));
  };
```

**6. `visibilitychange`.** In the `else` branch, delete `awaiting = null;`.

**7. README.** In `README.md` line 18, describe Stroll as walking slowly to each tree and lingering about six seconds before walking on. Keep the rest of the sentence about sound.

- [ ] **Step 4: Run the unit tests to verify they pass**

Run: `npx vitest run tests/unit/ui/stroll.test.ts && npm test && npx astro check`
Expected: all pass, 0 errors.

- [ ] **Step 5: Update the Stroll browser tests**

In `tests/e2e/stroll.spec.ts`:
- Change both `toHaveAttribute('data-station', '1', { timeout: 8_000 })` assertions to `{ timeout: 15_000 }`.
- Add:

```ts
test('Stroll walks to the first tree at strolling pace and lingers there', async ({ page }) => {
  // #given
  await startStroll(page);
  const started = Date.now();

  // #when
  await expect(page.locator('body')).toHaveAttribute('data-station', '1', { timeout: 15_000 });
  const reached = Date.now() - started;
  await expect(page.locator('body')).toHaveAttribute('data-station', '2', { timeout: 20_000 });
  const walkedOn = Date.now() - started;

  // #then
  expect(reached).toBeGreaterThan(4_000 + 2_000);
  expect(walkedOn - reached).toBeGreaterThan(6_000 + 3_500 - 1_500);
});
```

How the bounds are derived:
- The opening dwell is 4 s. `data-station` flips at the 0.58 crossing of a 7 s walk, so it flips after at least 2 s of walking.
- Between the two flips there is the rest of the walk to tree 1, plus a 6 s dwell, plus the first half of the next walk: at least 6 s + 3.5 s, less a 1.5 s tolerance.

- [ ] **Step 6: Build, run the Stroll browser tests and commit**

Run: `npm run build && npx playwright test tests/e2e/stroll.spec.ts`
Expected: all pass.

```bash
git add src/ui/stroll.ts tests/unit/ui/stroll.test.ts tests/e2e/stroll.spec.ts README.md
git commit -m "feat(stroll): walk to each tree at strolling pace and dwell from the moment the walk lands"
```

---

### Task 6: Footsteps

**Files:**
- Modify: `src/orchard/scene.ts` (frame loop)
- Test: `tests/unit/orchard/walk-motion.test.ts` (already covers the math); `tests/e2e/walk.spec.ts`

**Interfaces:**
- Consumes: `stepBob`, `bobOffset`, `BOB_HEIGHT`, `PHONE_BOB_HEIGHT`, `BobState` (Task 2); `path.walking(t)` and `path.positionAt(t)` (Task 1); `cam`, `isPhone`, `reducedMotion` in `scene.ts`.
- Produces: `document.body.dataset.bob` set to the current bob amplitude rounded to 2 decimals. It is only written when it changes, and it is a test hook.

- [ ] **Step 1: Write the failing browser test**

Add to `tests/e2e/walk.spec.ts`:

```ts
test('footsteps bob while walking between trees and stop at rest', async ({ page }) => {
  // #given
  await waitForOrchard(page);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 1, instant: true } })));
  await page.waitForTimeout(500);

  // #when
  await page.keyboard.press('ArrowRight');
  const peak = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let best = 0;
        const started = performance.now();
        const watch = (): void => {
          best = Math.max(best, Number(document.body.dataset.bob ?? 0));
          if (performance.now() - started < 2_500) requestAnimationFrame(watch);
          else resolve(best);
        };
        requestAnimationFrame(watch);
      }),
  );

  // #then
  expect(peak).toBeGreaterThan(0.1);
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset.bob ?? 0)), { timeout: 8_000 }).toBe(0);
});

test('footsteps never bob under reduced motion', async ({ page }) => {
  // #given
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-orchard', 'frozen', { timeout: 30_000 });

  // #when
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2_000);

  // #then
  expect(await page.evaluate(() => document.body.dataset.bob ?? '0')).toBe('0');
});
```

- [ ] **Step 2: Build and run it to verify it fails**

Run: `npm run build && npx playwright test tests/e2e/walk.spec.ts -g "footsteps"`
Expected: FAIL, because `peak` is 0 (`data-bob` is never set).

- [ ] **Step 3: Implement the bob in the frame loop**

In `src/orchard/scene.ts`:

**1. Imports.** Extend the `./walk-motion` import with `BOB_HEIGHT, bobOffset, PHONE_BOB_HEIGHT, stepBob, type BobState`.

**2. State.** Next to `gaze`, add:

```ts
  let bob: BobState = { phase: 0, amp: 0 };
  let lastBob = '';
```

**3. Frame loop.** In `frame`:
- Capture the previous position before stepping the spring: `const before = path.positionAt(cam.t);`.
- After `camera.lookAt(...)`, add:

```ts
    if (!reducedMotion) {
      const after = path.positionAt(cam.t);
      const moved = Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
      bob = stepBob(bob, moved, dt, path.walking(cam.t));
      const offset = bobOffset(bob, isPhone ? PHONE_BOB_HEIGHT : BOB_HEIGHT);
      camera.position.y += offset.y;
      camera.rotateZ(offset.roll);
      const shown = bob.amp < 0.005 ? '0' : bob.amp.toFixed(2);
      if (shown !== lastBob) {
        lastBob = shown;
        document.body.dataset.bob = shown;
      }
    }
```

For a walk between trees, the camera covers about 35 units in about 2.5 s, roughly 14 units/s. That is above `BOB_FULL_SPEED = 8`, so the amplitude reaches 1 mid-walk. The test only needs more than 0.1.

- [ ] **Step 4: Build and run the test to verify it passes**

Run: `npm run build && npx playwright test tests/e2e/walk.spec.ts`
Expected: all pass.

- [ ] **Step 5: Full check and commit**

Run: `npm test && npx astro check && npm run check:size`
Expected: all pass, 0 errors, size OK.

```bash
git add src/orchard/scene.ts tests/e2e/walk.spec.ts
git commit -m "feat(walk): a soft footstep bob between trees that settles when you stop"
```

---

### Task 7: Breeze

**Files:**
- Create: `src/orchard/breeze.ts`
- Modify:
  - `src/orchard/materials.ts` (`BreezeUniforms`, `createBreezeUniforms`, `calmBreeze`, the `BREEZE` define in glyph, disc and branch shaders)
  - `src/orchard/tree-view.ts` (`ViewContext.breeze`; pass the breeze to the points, branches, fruit and anomaly materials)
  - `src/orchard/season-view.ts` (frost and blossom layers)
  - `src/orchard/sap-view.ts` (pulses and message)
  - `src/orchard/scene.ts` (create `ctx.breeze`)
  - `src/orchard/life.ts` (drive the breeze; autumn leaves)
  - `src/orchard/capture.ts` (calm the breeze inside `renderPng`)
  - `tests/unit/orchard/fake-view-context.ts` (add `breeze`)
- Test: `tests/unit/orchard/breeze.test.ts`, `tests/unit/orchard/materials-breeze.test.ts`

**Interfaces:**
- Consumes: `seeded` from `../lib/prng`; `sap.spawnLeaf(view, glyphIndex)` (existing); `atmosphereFor(date).season` (existing).
- Produces:
  - `BREEZE_AMPLITUDE = 0.35`, `BREEZE_IDLE = 0.05`, `BREEZE_REF_HEIGHT = 14`, `GUST_SPEED = 6`, `GUST_WIDTH = 10`, `GUST_SPAN = 48`, `GUST_GAP_MIN = 8`, `GUST_GAP_MAX = 15`
  - `interface Gust { id: number; dirX: number; dirZ: number; originX: number; originZ: number; front: number; strength: number }`
  - `interface Breeze { update(nowSec: number, cameraX: number, cameraZ: number): Gust }`
  - `createBreeze(rng?: () => number): Breeze`
  - `gustAt(g: Gust, x: number, z: number): number`
  - `crossed(g: Gust, previousFront: number, x: number, z: number): boolean`
  - `interface BreezeUniforms { uBreeze: { value: THREE.Vector4 }; uBreezeOrigin: { value: THREE.Vector2 }; uBreezeIdle: SharedUniform; uBreezeTime: SharedUniform }`
  - `createBreezeUniforms(): BreezeUniforms`
  - `calmBreeze(u: BreezeUniforms): () => void`
  - `ViewContext.breeze: BreezeUniforms`
  - The material factories accept an optional `breeze?: BreezeUniforms`.

- [ ] **Step 1: Write the failing model tests**

Create `tests/unit/orchard/breeze.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createBreeze, crossed, GUST_GAP_MAX, GUST_GAP_MIN, GUST_SPAN, GUST_SPEED, gustAt } from '../../../src/orchard/breeze';

const constant = (v: number) => (): number => v;

describe('breeze', () => {
  it('keeps gust strength between calm and full everywhere', () => {
    // #given
    const breeze = createBreeze();

    // #when
    const strengths: number[] = [];
    for (let t = 0; t < 120; t += 0.25) {
      const g = breeze.update(t, 0, 0);
      for (let x = -40; x <= 40; x += 10) strengths.push(gustAt(g, x, 0));
    }

    // #then
    expect(strengths.every((s) => s >= 0 && s <= 1)).toBe(true);
    expect(Math.max(...strengths)).toBeGreaterThan(0.5);
  });

  it('moves a gust front across at the set speed', () => {
    // #given
    const breeze = createBreeze(constant(0));
    const first = breeze.update(GUST_GAP_MIN + 1, 0, 0);

    // #when
    const later = breeze.update(GUST_GAP_MIN + 2, 0, 0);

    // #then
    expect(later.id).toBe(first.id);
    expect(later.front - first.front).toBeCloseTo(GUST_SPEED);
  });

  it('starts each gust between the shortest and longest gap after the last one began', () => {
    // #given
    const breeze = createBreeze();
    const starts: number[] = [];
    let id = -1;

    // #when
    for (let t = 0; t < 300; t += 0.05) {
      const g = breeze.update(t, 0, 0);
      if (g.id !== id && g.strength > 0) {
        id = g.id;
        starts.push(t);
      }
    }
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);

    // #then
    expect(gaps.length).toBeGreaterThan(10);
    gaps.forEach((gap) => {
      expect(gap).toBeGreaterThanOrEqual(GUST_GAP_MIN - 0.1);
      expect(gap).toBeLessThanOrEqual(GUST_GAP_MAX + 0.1);
    });
  });

  it('finishes a gust before the next one can start', () => {
    // #then
    expect(GUST_SPAN / GUST_SPEED).toBeLessThanOrEqual(GUST_GAP_MIN);
  });

  it('notices the front passing a tree exactly once', () => {
    // #given
    const breeze = createBreeze(constant(0));
    let previous = Number.NEGATIVE_INFINITY;
    let id = -1;
    let passes = 0;

    // #when
    for (let t = GUST_GAP_MIN; t < GUST_GAP_MIN + GUST_SPAN / GUST_SPEED; t += 1 / 60) {
      const g = breeze.update(t, 0, 0);
      if (g.id !== id) {
        id = g.id;
        previous = Number.NEGATIVE_INFINITY;
      }
      if (crossed(g, previous, 5, 0)) passes += 1;
      previous = g.front;
    }

    // #then
    expect(passes).toBe(1);
  });
});
```

Create `tests/unit/orchard/materials-breeze.test.ts`:

```ts
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { calmBreeze, createBranchMaterial, createBreezeUniforms, createDiscMaterial, createGlyphMaterial } from '../../../src/orchard/materials';

const breeze = createBreezeUniforms();

describe('breeze in materials', () => {
  it('sways tree glyphs, discs and branches when asked to, sharing one set of uniforms', () => {
    // #when
    const glyph = createGlyphMaterial({ texture: new THREE.Texture(), cols: 1, rows: 1, far: 0, near: 0, uScale: { value: 1 }, uSky: { value: 1 }, breeze });
    const disc = createDiscMaterial({ color: 0, size: 1, uScale: { value: 1 }, uSky: { value: 1 }, breeze });
    const branch = createBranchMaterial({ color: 0, uGrow: { value: 0 }, breeze });

    // #then
    [glyph, disc, branch].forEach((m) => {
      expect(m.defines.BREEZE).toBe('');
      expect(m.uniforms.uBreeze).toBe(breeze.uBreeze);
    });
  });

  it('leaves materials still when no breeze is passed', () => {
    // #when
    const disc = createDiscMaterial({ color: 0, size: 1, uScale: { value: 1 }, uSky: { value: 1 } });

    // #then
    expect(disc.defines.BREEZE).toBeUndefined();
  });

  it('calms the breeze for a capture and restores it afterwards', () => {
    // #given
    breeze.uBreeze.value.set(1, 0, 3, 0.8);
    breeze.uBreezeIdle.value = 0.05;

    // #when
    const restore = calmBreeze(breeze);
    const calm = [breeze.uBreeze.value.w, breeze.uBreezeIdle.value];
    restore();

    // #then
    expect(calm).toEqual([0, 0]);
    expect([breeze.uBreeze.value.w, breeze.uBreezeIdle.value]).toEqual([0.8, 0.05]);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/breeze.test.ts tests/unit/orchard/materials-breeze.test.ts`
Expected: FAIL, because the `breeze` module is missing and the material exports are missing.

- [ ] **Step 3: Implement `breeze.ts`**

Create `src/orchard/breeze.ts`:

```ts
import { seeded } from '../lib/prng';

export const BREEZE_AMPLITUDE = 0.35;
export const BREEZE_IDLE = 0.05;
export const BREEZE_REF_HEIGHT = 14;
export const GUST_SPEED = 6;
export const GUST_WIDTH = 10;
export const GUST_SPAN = 48;
export const GUST_GAP_MIN = 8;
export const GUST_GAP_MAX = 15;
const GUST_DURATION = GUST_SPAN / GUST_SPEED;

export interface Gust {
  id: number;
  dirX: number;
  dirZ: number;
  originX: number;
  originZ: number;
  front: number;
  strength: number;
}

export interface Breeze {
  update(nowSec: number, cameraX: number, cameraZ: number): Gust;
}

export function createBreeze(rng: () => number = seeded('breeze')): Breeze {
  let id = 0;
  let start = GUST_GAP_MIN + rng() * (GUST_GAP_MAX - GUST_GAP_MIN);
  let gust: Gust = { id, dirX: 1, dirZ: 0, originX: 0, originZ: 0, front: -GUST_SPAN / 2, strength: 0 };
  let begun = false;

  return {
    update(nowSec: number, cameraX: number, cameraZ: number): Gust {
      while (nowSec >= start + GUST_DURATION) {
        start += GUST_GAP_MIN + rng() * (GUST_GAP_MAX - GUST_GAP_MIN);
        begun = false;
      }
      if (nowSec < start) return { ...gust, strength: 0 };
      if (!begun) {
        begun = true;
        id += 1;
        const angle = 0.9 + 0.5 * Math.sin(nowSec / 90) + (rng() - 0.5) * 0.7;
        gust = { id, dirX: Math.cos(angle), dirZ: Math.sin(angle), originX: cameraX, originZ: cameraZ, front: -GUST_SPAN / 2, strength: 0 };
      }
      const progress = (nowSec - start) / GUST_DURATION;
      gust = { ...gust, front: -GUST_SPAN / 2 + GUST_SPAN * progress, strength: Math.sin(Math.PI * progress) };
      return gust;
    },
  };
}

const alongOf = (g: Gust, x: number, z: number): number => (x - g.originX) * g.dirX + (z - g.originZ) * g.dirZ;

export function gustAt(g: Gust, x: number, z: number): number {
  const d = (alongOf(g, x, z) - g.front) / GUST_WIDTH;
  return g.strength * Math.exp(-d * d);
}

export function crossed(g: Gust, previousFront: number, x: number, z: number): boolean {
  if (g.strength <= 0) return false;
  const along = alongOf(g, x, z);
  return previousFront < along && along <= g.front;
}
```

With `rng = () => 0`, the first gust starts at `GUST_GAP_MIN` and the next one `GUST_GAP_MIN` after that. The front-speed test samples inside the first gust, so its two samples share an `id`.

- [ ] **Step 4: Add the shader chunk and uniforms in `materials.ts`**

In `src/orchard/materials.ts`:

**1. Imports.** Add `import { BREEZE_AMPLITUDE, BREEZE_REF_HEIGHT, GUST_WIDTH } from './breeze';`.

**2. Uniform types and the shader chunk.** Add:

```ts
export interface BreezeUniforms {
  uBreeze: { value: THREE.Vector4 };
  uBreezeOrigin: { value: THREE.Vector2 };
  uBreezeIdle: SharedUniform;
  uBreezeTime: SharedUniform;
}

export function createBreezeUniforms(): BreezeUniforms {
  return {
    uBreeze: { value: new THREE.Vector4(1, 0, 0, 0) },
    uBreezeOrigin: { value: new THREE.Vector2(0, 0) },
    uBreezeIdle: { value: 0 },
    uBreezeTime: { value: 0 },
  };
}

export function calmBreeze(u: BreezeUniforms): () => void {
  const strength = u.uBreeze.value.w;
  const idle = u.uBreezeIdle.value;
  u.uBreeze.value.w = 0;
  u.uBreezeIdle.value = 0;
  return () => {
    u.uBreeze.value.w = strength;
    u.uBreezeIdle.value = idle;
  };
}

const BREEZE_CHUNK = /* glsl */ `
  #ifdef BREEZE
  uniform vec4 uBreeze;
  uniform vec2 uBreezeOrigin;
  uniform float uBreezeIdle;
  uniform float uBreezeTime;
  vec3 breezeOffset(vec3 world) {
    float h = clamp(world.y / ${BREEZE_REF_HEIGHT.toFixed(1)}, 0.0, 1.0);
    h *= h;
    float along = dot(world.xz - uBreezeOrigin, uBreeze.xy);
    float d = (along - uBreeze.z) / ${GUST_WIDTH.toFixed(1)};
    float gust = uBreeze.w * exp(-d * d);
    float idle = uBreezeIdle * sin(uBreezeTime * 0.6 + world.x * 0.15 + world.z * 0.1);
    vec2 push = uBreeze.xy * (${BREEZE_AMPLITUDE.toFixed(2)} * gust + idle);
    return vec3(push.x, 0.0, push.y) * h;
  }
  #endif
`;

const breezePosition = /* glsl */ `
    vec4 world = modelMatrix * vec4(position, 1.0);
    #ifdef BREEZE
    world.xyz += breezeOffset(world.xyz);
    #endif
    vec4 mv = viewMatrix * world;
`;
```

**3. Glyph and disc vertex shaders.** Insert `${BREEZE_CHUNK}` before `void main()`. Replace `vec4 mv = modelViewMatrix * vec4(position, 1.0);` with `${breezePosition}`. The two shader constants become template literals that interpolate these. Declare `BREEZE_CHUNK` and `breezePosition` above `GLYPH_VERTEX` so they are initialized first.

**4. Branch vertex shader.** Insert `${BREEZE_CHUNK}` before `void main()`. Replace its `gl_Position` line with:

```glsl
    vec4 world = modelMatrix * vec4(position, 1.0);
    #ifdef BREEZE
    world.xyz += breezeOffset(world.xyz);
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
```

**5. Factory options.** Add `breeze?: BreezeUniforms` to the option types of `createGlyphMaterial`, `createDiscMaterial` and `createBranchMaterial`. In each factory:
- Merge `...(o.breeze ? { BREEZE: '' } : {})` into `defines`. `createGlyphMaterial` already builds `defines` for `TINT`; the other two get a `defines` object.
- Merge `...(o.breeze ?? {})` into `uniforms`.

- [ ] **Step 5: Pass the breeze uniforms through every tree layer**

- **`tree-view.ts`:** add `breeze: BreezeUniforms;` to `ViewContext` (import the type from `./materials`). Pass `breeze: ctx.breeze` to `createDiscMaterial` in `createFruit`, to `createGlyphMaterial` in `createAnomalyGlyph` and in `createTreeView` (the points), and to `createBranchMaterial` in `createTreeView`.
- **`season-view.ts`:** add `breeze: ctx.breeze` to the `createGlyphMaterial` call at line 82 and the `createDiscMaterial` call at line 88.
- **`sap-view.ts`:** add `breeze: ctx.breeze` to both `createGlyphMaterial` calls (lines 53 and 144).
- **`scene.ts`:** build `ctx` with `breeze: createBreezeUniforms()` (import it from `./materials`).
- **`fake-view-context.ts`:** add `breeze: createBreezeUniforms(),` (import it from `../../../src/orchard/materials`).

The ground, sky, forest, markers, weather and nursery calls stay without `breeze`.

- [ ] **Step 6: Drive the breeze, spawn autumn leaves, and calm it for captures**

In `src/orchard/life.ts`:

**1. Imports.**

```ts
import { seeded } from '../lib/prng';
import { atmosphereFor } from './atmosphere';
import { BREEZE_IDLE, createBreeze, crossed } from './breeze';
```

**2. State.** Inside `attachLife`, after `seasons.apply(...)`:

```ts
  const breeze = createBreeze();
  const leafRng = seeded('gust-leaves');
  const u = handle.ctx.breeze;
  let previousFront = Number.NEGATIVE_INFINITY;
  let gustId = -1;
  const autumn = (): boolean => atmosphereFor(options.now()).season === 'autumn';
```

**3. Frame update.** Inside the existing `handle.onFrame` callback, before `sap.update(...)`:

```ts
    const g = breeze.update(nowSec, handle.camera.position.x, handle.camera.position.z);
    u.uBreeze.value.set(g.dirX, g.dirZ, g.front, g.strength);
    u.uBreezeOrigin.value.set(g.originX, g.originZ);
    u.uBreezeIdle.value = BREEZE_IDLE;
    u.uBreezeTime.value = nowSec;
    if (g.id !== gustId) {
      gustId = g.id;
      previousFront = Number.NEGATIVE_INFINITY;
    }
    if (g.strength > 0 && autumn()) {
      for (const i of visible) {
        const view = handle.views[i];
        if (!crossed(g, previousFront, view.group.position.x, view.group.position.z) || view.glyphCount === 0) continue;
        const count = 2 + Math.floor(leafRng() * 3);
        for (let k = 0; k < count; k++) sap.spawnLeaf(view, Math.floor(leafRng() * view.glyphCount));
      }
    }
    previousFront = g.front;
```

`onFrame` never runs under reduced motion, so `uBreezeIdle` and the strength stay 0 there. The capture page runs with `reducedMotion: true`, so its images stay deterministic.

**4. Captures.** In `src/orchard/capture.ts`, `renderPng`:
- Add `const restoreBreeze = calmBreeze(ctx.breeze);` right after `const restoreMarkers = hideLayer(scene, MARKERS_LAYER);`.
- Add `restoreBreeze();` in the `finally` block next to `restoreMarkers();`.
- Import `calmBreeze` from `./materials`.

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/breeze.test.ts tests/unit/orchard/materials-breeze.test.ts && npm test && npx astro check`
Expected: all pass, 0 errors.

- [ ] **Step 8: Build, check budgets and look at it**

Run: `npm run build && npm run check:size && npx playwright test tests/e2e/nursery.spec.ts tests/e2e/capture.spec.ts`
Expected: size OK, draw calls ≤ 40, capture tests pass. If `tests/e2e/capture.spec.ts` doesn't exist, run `npx playwright test -g capture`.

Then take two screenshots 3 s apart at a tree, at 1440×900, with this throwaway script. Write it to `/tmp/breeze-shot.mjs`, never inside the repo, and run it with `node /tmp/breeze-shot.mjs`:

```js
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:4321/');
await page.waitForSelector('body[data-orchard="running"]', { timeout: 30000 });
await page.evaluate(() => window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: 3, instant: true } })));
await page.waitForTimeout(12000);
await page.screenshot({ path: '/tmp/breeze-a.png' });
await page.waitForTimeout(3000);
await page.screenshot({ path: '/tmp/breeze-b.png' });
await browser.close();
```

Read both PNGs. The tree canopies should be shifted slightly between them, and trunks and the ground should be unchanged. Report what you see.

- [ ] **Step 9: Commit**

```bash
git add src/orchard/breeze.ts src/orchard/materials.ts src/orchard/tree-view.ts src/orchard/season-view.ts src/orchard/sap-view.ts src/orchard/scene.ts src/orchard/life.ts src/orchard/capture.ts tests/unit/orchard/breeze.test.ts tests/unit/orchard/materials-breeze.test.ts tests/unit/orchard/fake-view-context.ts
git commit -m "feat(orchard): a breeze rolls gusts through the canopies, lifting a few leaves in autumn"
```

---

### Task 8: Garden path glow

**Files:**
- Create: `src/orchard/path-glow.ts`
- Modify: `src/orchard/materials.ts` (disc `GLOW` define), `src/orchard/ground.ts` (`aAlong` and the glow uniform), `src/orchard/scene.ts` (walker position)
- Test: `tests/unit/orchard/path-glow.test.ts`

**Interfaces:**
- Consumes: `CameraPath.positionAt` (Task 1); `layout.path: XZ[]`; `createDiscMaterial` (with the Task 7 options).
- Produces:
  - `GLOW_AHEAD = 14`, `GLOW_BOOST = 1.2`
  - `pathAlongs(path: XZ[]): number[]`
  - `stationAlongs(points: V3[], path: XZ[], alongs: number[]): number[]`
  - `walkerAlong(t: number, stations: number[]): number`
  - `glowAt(along: number, walker: number): number`
  - `createGround(layout, ctx, isPhone, uAlong: SharedUniform)` gains its 4th parameter.

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/orchard/path-glow.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { createCameraPath } from '../../../src/orchard/camera-path';
import { GLOW_AHEAD, glowAt, pathAlongs, stationAlongs, walkerAlong } from '../../../src/orchard/path-glow';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const camera = createCameraPath(layout.stations, 1.6);
const alongs = pathAlongs(layout.path);
const stations = stationAlongs(layout.stations.map((_, k) => camera.positionAt(k)), layout.path, alongs);

describe('garden path glow', () => {
  it('measures distance along the trail from its first point', () => {
    // #then
    expect(alongs[0]).toBe(0);
    expect(alongs.every((a, i) => i === 0 || a > alongs[i - 1])).toBe(true);
  });

  it('places every station further along the trail than the one before', () => {
    // #then
    expect(stations.every((a, i) => i === 0 || a >= stations[i - 1])).toBe(true);
    expect(stations.at(-1)).toBeGreaterThan(stations[0]);
  });

  it('moves the walker smoothly between stations', () => {
    // #then
    expect(walkerAlong(2.5, stations)).toBeCloseTo((stations[2] + stations[3]) / 2);
    expect(walkerAlong(-1, stations)).toBe(stations[0]);
    expect(walkerAlong(99, stations)).toBe(stations.at(-1));
  });

  it('lights the stretch just ahead of the walker and nothing behind or far ahead', () => {
    // #then
    expect(glowAt(100 + GLOW_AHEAD / 2, 100)).toBeGreaterThan(0.9);
    expect(glowAt(95, 100)).toBe(0);
    expect(glowAt(100 + GLOW_AHEAD + 1, 100)).toBe(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/path-glow.test.ts`
Expected: FAIL with a missing-module error.

- [ ] **Step 3: Implement `path-glow.ts`**

Create `src/orchard/path-glow.ts`:

```ts
import type { V3 } from './camera';
import type { XZ } from './spiral';

export const GLOW_AHEAD = 14;
export const GLOW_BOOST = 1.2;
const GLOW_RAMP = 2;
const GLOW_FADE = 5;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function pathAlongs(path: XZ[]): number[] {
  const out: number[] = [];
  path.forEach((p, i) => out.push(i === 0 ? 0 : out[i - 1] + Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z)));
  return out;
}

export function stationAlongs(points: V3[], path: XZ[], alongs: number[]): number[] {
  let floor = 0;
  return points.map((point) => {
    let best = 0;
    let bestD = Number.POSITIVE_INFINITY;
    path.forEach((p, i) => {
      const d = Math.hypot(p.x - point[0], p.z - point[2]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    floor = Math.max(floor, alongs[best] ?? 0);
    return floor;
  });
}

export function walkerAlong(t: number, stations: number[]): number {
  if (stations.length === 0) return 0;
  const clamped = Math.min(stations.length - 1, Math.max(0, Number.isFinite(t) ? t : 0));
  const k = Math.min(Math.floor(clamped), stations.length - 2);
  if (k < 0) return stations[0];
  return stations[k] + (stations[k + 1] - stations[k]) * (clamped - k);
}

export function glowAt(along: number, walker: number): number {
  const d = along - walker;
  return smoothstep(0, GLOW_RAMP, d) * smoothstep(GLOW_AHEAD, GLOW_AHEAD - GLOW_FADE, d);
}
```

`glowAt` is the reference for the shader; keep the two in step.

- [ ] **Step 4: Add the glow to the disc material and the trail**

In `src/orchard/materials.ts`:

**1. Option.** Add `glow?: SharedUniform` to `createDiscMaterial`'s options. When it is present, add the define `GLOW: ''` and the uniform `uAlong: o.glow`.

**2. `DISC_VERTEX`.** Add before `void main()`:

```glsl
  #ifdef GLOW
  attribute float aAlong;
  uniform float uAlong;
  varying float vGlow;
  #endif
```

and inside `main()`, after `vShow = …;`:

```glsl
    #ifdef GLOW
    float ahead = aAlong - uAlong;
    vGlow = smoothstep(0.0, 2.0, ahead) * smoothstep(${GLOW_AHEAD.toFixed(1)}, ${(GLOW_AHEAD - 5).toFixed(1)}, ahead);
    #endif
```

**3. `DISC_FRAGMENT`.** Add `#ifdef GLOW varying float vGlow; #endif`, split over three lines as in the vertex shader. Change the color line to:

```glsl
    vec3 color = uColor * uSky;
    #ifdef GLOW
    color *= 1.0 + ${GLOW_BOOST.toFixed(1)} * vGlow;
    #endif
    gl_FragColor = vec4(color, a);
```

**4. Imports.** Import `GLOW_AHEAD` and `GLOW_BOOST` from `./path-glow`.

In `src/orchard/ground.ts`:

**1. Signature.** Change to `export function createGround(layout: SpiralLayout, ctx: ViewContext, isPhone: boolean, uAlong: SharedUniform): THREE.Group`, importing `SharedUniform` from `./materials` and `pathAlongs` from `./path-glow`.

**2. Trail layer.** Build it with its own geometry instead of the `points` helper:

```ts
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trail, 3));
  trailGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(Array(trail.length / 3).fill(1), 1));
  trailGeometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(pathAlongs(layout.path), 1));
  const trailPoints = new THREE.Points(trailGeometry, createDiscMaterial({ color: PATH_COLOR, size: 0.16, uScale: ctx.uScale, uSky: ctx.uSky, glow: uAlong }));
```

and add `trailPoints` to the group in place of the old trail `points(...)` call.

In `src/orchard/scene.ts`:

**1. Ground.** Before `scene.add(createGround(...))`:

```ts
  const uAlong = { value: 0 };
  const trailAlongs = pathAlongs(layout.path);
```

and pass `uAlong` as the 4th argument.

**2. Station positions.** After `let path = createCameraPath(...)`, add:

```ts
  const alongsFor = (p: CameraPath): number[] => stationAlongs(layout.stations.map((_, k) => p.positionAt(k)), layout.path, trailAlongs);
  let glowStations = alongsFor(path);
```

In `resize`, after rebuilding `path`, add `glowStations = alongsFor(path);`.

**3. Frame loop.** In `frame`, after `cam = …`, add `uAlong.value = walkerAlong(cam.t, glowStations);`.

**4. Imports.** Import `pathAlongs`, `stationAlongs` and `walkerAlong` from `./path-glow`, and `type CameraPath` from `./camera-path`.

Check every other caller of `createGround` with a search (`grep -rn createGround src tests`) and pass `{ value: 0 }` where a test calls it.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run tests/unit/orchard/path-glow.test.ts && npm test && npx astro check`
Expected: all pass, 0 errors.

- [ ] **Step 6: Build, check budgets and look at it**

Run: `npm run build && npm run check:size && npx playwright test tests/e2e/nursery.spec.ts`
Expected: size OK, draw calls ≤ 40.

Then screenshot station 2 at 1440×900 with a copy of the script from Task 7, Step 8 (station 2, a single screenshot after 3 s, saved as `/tmp/glow.png`). Read the PNG. The cyan ground trail should be brighter just ahead of the camera, toward the next tree. Report what you see.

- [ ] **Step 7: Commit**

```bash
git add src/orchard/path-glow.ts src/orchard/materials.ts src/orchard/ground.ts src/orchard/scene.ts tests/unit/orchard/path-glow.test.ts
git commit -m "feat(orchard): the garden path glows softly for a few steps ahead of the walker"
```

---

### Task 9: Dawn and dusk motes

**Files:**
- Modify: `src/orchard/weather.ts`, `src/orchard/weather-view.ts`, `src/orchard/extras.ts:37`
- Test: `tests/unit/orchard/weather.test.ts`, `tests/unit/orchard/weather-view.test.ts`

**Interfaces:**
- Consumes: `WeatherKind`, `SkyPhase`; `createGlyphMaterial`'s existing `tint` option (it defines `TINT` and reads `aTint`).
- Produces:
  - `MOTE_SHARE = 0.15`, `MOTE_COLOR = 0xffd98a`
  - `moteShare(kind: WeatherKind, phase: SkyPhase, reducedMotion: boolean): number`
  - `isMote(index: number, share: number): boolean`
  - `WeatherView.apply(kind: WeatherKind, motes?: number): void`

- [ ] **Step 1: Write the failing tests**

Add to `tests/unit/orchard/weather.test.ts`:

```ts
describe('motes', () => {
  it('drift in at dawn and dusk in every season but summer nights keep their fireflies', () => {
    // #then
    expect(moteShare('snow', 'dawn', false)).toBe(MOTE_SHARE);
    expect(moteShare('leaves', 'dusk', false)).toBe(MOTE_SHARE);
    expect(moteShare('fireflies', 'dusk', false)).toBe(0);
  });

  it('stay away in daylight, at night and under reduced motion', () => {
    // #then
    expect([moteShare('snow', 'day', false), moteShare('snow', 'night', false), moteShare('snow', 'dawn', true)]).toEqual([0, 0, 0]);
  });

  it('make up about the given share of particles, spread through the list', () => {
    // #when
    const motes = Array.from({ length: 600 }, (_, i) => isMote(i, MOTE_SHARE)).filter(Boolean).length;
    const early = Array.from({ length: 100 }, (_, i) => isMote(i, MOTE_SHARE)).filter(Boolean).length;

    // #then
    expect(motes / 600).toBeCloseTo(MOTE_SHARE, 1);
    expect(early).toBeGreaterThan(5);
  });
});
```

Add `isMote`, `MOTE_SHARE` and `moteShare` to the file's import from `../../../src/orchard/weather`.

Add to `tests/unit/orchard/weather-view.test.ts`, following its existing harness. Read the file first and use its scene and context fakes:

```ts
  it('tints the mote share of particles and keeps them from falling', () => {
    // #given
    const view = createWeatherView(scene, ctx, false, false);
    view.apply('snow', MOTE_SHARE);
    const points = scene.children.at(-1) as THREE.Points;
    const tint = points.geometry.attributes.aTint.array as Float32Array;
    const position = points.geometry.attributes.position.array as Float32Array;
    const moteIndex = Array.from(tint).findIndex((v) => v === 1);
    const heightBefore = position[moteIndex * 3 + 1];

    // #when
    view.update(1, 1, 0, 0);

    // #then
    expect(moteIndex).toBeGreaterThanOrEqual(0);
    expect(Math.abs(position[moteIndex * 3 + 1] - heightBefore)).toBeLessThan(0.05);
  });
```

Adapt `scene` and `ctx` to the names the file already uses. Import `MOTE_SHARE` from `weather`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/weather.test.ts tests/unit/orchard/weather-view.test.ts`
Expected: FAIL, because the exports and the `aTint` attribute are missing.

- [ ] **Step 3: Implement the motes**

In `src/orchard/weather.ts`, add:

```ts
export const MOTE_SHARE = 0.15;
export const MOTE_COLOR = 0xffd98a;
const GOLDEN = 0.6180339887;

export function moteShare(kind: WeatherKind, phase: SkyPhase, reducedMotion: boolean): number {
  if (reducedMotion || kind === 'fireflies') return 0;
  return phase === 'dawn' || phase === 'dusk' ? MOTE_SHARE : 0;
}

export function isMote(index: number, share: number): boolean {
  return ((index * GOLDEN) % 1) < share;
}
```

In `src/orchard/weather-view.ts`:

**1. Interface.** Change to `apply(kind: WeatherKind, motes?: number): void;`.

**2. Tint attribute.** Add `const tint = new Float32Array(MAX);` and register it after `aAlpha`:

```ts
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
```

**3. Material.** Create it with `tint: MOTE_COLOR` (import `MOTE_COLOR`, `isMote` and `type` nothing else from `./weather`).

**4. `apply`.** Track `let share = 0;`. In `apply(next, motes = 0)`:
- Return early only when both `next === kind` and `motes === share`, and set `share = motes`.
- In the per-particle loop, set `tint[i] = isMote(i, share) ? 1 : 0;` and use the `'·'` glyph for motes: `glyph[i] = ctx.atlas.indexOf(tint[i] ? '·' : style.glyphs[i % style.glyphs.length]);`.
- Mark `geometry.attributes.aTint.needsUpdate = true;`.

**5. `update`.** For a mote:
- Use a fall of 0 and a sway of 0.25 in place of the style's values.
- Keep it inside the camera cylinder as other particles are.
- Set `alpha[i] = 0.45 + 0.35 * Math.sin(nowSec * 0.9 + p * 5);`.

Concretely, inside the loop:

```ts
        const mote = tint[i] === 1;
        const sway = mote ? 0.25 : style.sway;
        const fall = mote ? 0 : style.fall;
```

Then use `sway` and `fall` in the existing lines. Write `if (mote) alpha[i] = …;`. Set `geometry.attributes.aAlpha.needsUpdate = true;` when `style.blink || share > 0`.

**6. `extras.ts`.** Line 37 becomes:

```ts
    const kind = weatherFor(atm.season, atm.phase);
    weather.apply(kind, moteShare(kind, atm.phase, handle.reducedMotion));
```

Import `moteShare` from `./weather`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/weather.test.ts tests/unit/orchard/weather-view.test.ts && npm test && npx astro check`
Expected: all pass, 0 errors.

- [ ] **Step 5: Build, check draw calls and commit**

Run: `npm run build && npm run check:size && npx playwright test tests/e2e/nursery.spec.ts`
Expected: size OK, draw calls ≤ 40 (the motes live in the weather layer).

```bash
git add src/orchard/weather.ts src/orchard/weather-view.ts src/orchard/extras.ts tests/unit/orchard/weather.test.ts tests/unit/orchard/weather-view.test.ts
git commit -m "feat(orchard): warm motes drift through the weather at dawn and dusk"
```

---

### Task 10: Daydream

**Files:**
- Create: `src/orchard/daydream.ts`
- Modify: `src/orchard/scene.ts` (frame loop, and `markInput` on every key)
- Modify: `README.md` (one line on the ambient touches)
- Test: `tests/unit/orchard/daydream.test.ts`

**Interfaces:**
- Consumes: `lastInput`, `traveller.running()`, `lean`, `sway`, `SWAY_YAW` in `scene.ts`; `body[data-strolling]` (set by Stroll) and `body[data-growing]` (set by Watch it grow).
- Produces:
  - `DAYDREAM_MS = 60000`, `DAYDREAM_PITCH_DEG = 12`, `DAYDREAM_YAW_DEG = 5`, `DAYDREAM_CYCLE_S = 40`, `DAYDREAM_IN_RATE = 0.5`, `DAYDREAM_OUT_RATE = 5`
  - `daydreamWanted(idleMs: number, busy: boolean): boolean`
  - `stepDaydream(amount: number, wanted: boolean, dt: number): number`
  - `daydreamLean(amount: number, nowSec: number): { yaw: number; pitch: number }`

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/orchard/daydream.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DAYDREAM_MS, DAYDREAM_PITCH_DEG, daydreamLean, daydreamWanted, stepDaydream } from '../../../src/orchard/daydream';

const FRAME = 1 / 60;
const run = (amount: number, wanted: boolean, seconds: number): number => {
  let a = amount;
  for (let f = 0; f < seconds * 60; f++) a = stepDaydream(a, wanted, FRAME);
  return a;
};

describe('daydream', () => {
  it('begins after a minute without input', () => {
    // #then
    expect([daydreamWanted(DAYDREAM_MS - 1, false), daydreamWanted(DAYDREAM_MS, false)]).toEqual([false, true]);
  });

  it('never begins while something else is moving the view', () => {
    // #then
    expect(daydreamWanted(DAYDREAM_MS * 2, true)).toBe(false);
  });

  it('drifts up into the canopy over about six seconds', () => {
    // #then
    expect(run(0, true, 1)).toBeLessThan(0.5);
    expect(run(0, true, 6)).toBeGreaterThan(0.9);
  });

  it('comes back within about half a second of any input', () => {
    // #then
    expect(run(1, false, 0.6)).toBeLessThan(0.06);
  });

  it('looks upward, never past twelve degrees, and not at all when awake', () => {
    // #when
    const pitches = Array.from({ length: 400 }, (_, i) => daydreamLean(1, i * 0.1).pitch);

    // #then
    expect(Math.min(...pitches)).toBeGreaterThan(0);
    expect(Math.max(...pitches)).toBeLessThanOrEqual((DAYDREAM_PITCH_DEG * Math.PI) / 180 + 1e-9);
    expect(daydreamLean(0, 12)).toEqual({ yaw: 0, pitch: 0 });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/unit/orchard/daydream.test.ts`
Expected: FAIL with a missing-module error.

- [ ] **Step 3: Implement `daydream.ts`**

Create `src/orchard/daydream.ts`:

```ts
export const DAYDREAM_MS = 60_000;
export const DAYDREAM_PITCH_DEG = 12;
export const DAYDREAM_YAW_DEG = 5;
export const DAYDREAM_CYCLE_S = 40;
export const DAYDREAM_IN_RATE = 0.5;
export const DAYDREAM_OUT_RATE = 5;
const RAD = Math.PI / 180;

export function daydreamWanted(idleMs: number, busy: boolean): boolean {
  return !busy && idleMs >= DAYDREAM_MS;
}

export function stepDaydream(amount: number, wanted: boolean, dt: number): number {
  const rate = wanted ? DAYDREAM_IN_RATE : DAYDREAM_OUT_RATE;
  const next = amount + ((wanted ? 1 : 0) - amount) * (1 - Math.exp(-dt * rate));
  return next < 1e-4 && !wanted ? 0 : next;
}

export function daydreamLean(amount: number, nowSec: number): { yaw: number; pitch: number } {
  if (amount === 0) return { yaw: 0, pitch: 0 };
  const cycle = (2 * Math.PI * nowSec) / DAYDREAM_CYCLE_S;
  return {
    yaw: amount * DAYDREAM_YAW_DEG * RAD * Math.sin(cycle * 0.5),
    pitch: amount * DAYDREAM_PITCH_DEG * RAD * (0.75 + 0.25 * Math.sin(cycle)),
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/unit/orchard/daydream.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Wire it into the frame loop**

In `src/orchard/scene.ts`:

**1. Imports.** Import `daydreamLean`, `daydreamWanted` and `stepDaydream` from `./daydream`.

**2. State.** Add `let dream = 0;` next to `bob`.

**3. Frame loop.** In `frame`, before `const look = leanDirection(...)`:

```ts
    const body = document.body;
    const busy = traveller.running() || document.querySelector('dialog[open]') !== null || body.hasAttribute('data-strolling') || body.hasAttribute('data-growing');
    dream = reducedMotion ? 0 : stepDaydream(dream, daydreamWanted(now - lastInput, busy), dt);
    const drift = daydreamLean(dream, now / 1000);
```

and change the `look` line to:

```ts
    const look = leanDirection(gaze.dir, lean.yaw + sway * SWAY_YAW + drift.yaw, lean.pitch + drift.pitch);
```

**4. Keys.** In the `keydown` binding, call `markInput();` as the first statement, so that any key press counts as input. Keep the later `markInput()` call or remove it as a duplicate.

**5. Touch.** In `touchStart`, also call `markInput();`.

**6. README.** Add one line to `README.md` after the Stroll line: a gentle breeze moves through the trees, footsteps bob as you walk, the garden path glows a few steps ahead, warm motes drift at dawn and dusk, and after a minute of stillness the view drifts up into the canopy. None of this happens with reduced motion on.

- [ ] **Step 6: Full verification**

Run:

```bash
npm test && npx astro check && npm run build && npm run capture:og && npm run check:size && npm run test:e2e
```

Expected:
- unit tests all pass, 0 errors
- size OK
- e2e all passed (1 skipped as before)
- the phone draw-call peak ≤ 40 in the nursery test log line

- [ ] **Step 7: Commit**

```bash
git add src/orchard/daydream.ts src/orchard/scene.ts tests/unit/orchard/daydream.test.ts README.md
git commit -m "feat(walk): after a minute of stillness the view drifts up into the canopy, and returns at a touch"
```

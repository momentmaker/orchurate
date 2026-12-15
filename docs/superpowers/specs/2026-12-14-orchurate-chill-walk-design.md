# orchurate: the chill walk

Status: draft for owner review · 2026-12-14
Builds on: `2026-12-14-orchurate-spiral-journey-design.md` (shipped).

## 1. Intent

The owner finds the scroll walk and Stroll "very rough and jagged". The vibe they want is "very chill, like walking into a beautiful orchard on a chill day". They approved a smooth-walk rework plus five touches (breeze, footsteps, garden path, motes, daydream). They approved raising the JavaScript budget to 172 KB rather than trimming features.

What was measured:

- The site holds 60 fps with no long tasks during a scripted wheel walk on a laptop GPU. The roughness comes from the motion model, not from dropped frames.

Why the motion is rough today (`src/orchard/camera.ts`, `src/orchard/scene.ts`):

1. **Stepped chase.** `stepCamera` is a first-order chase of the scroll position. Each wheel notch restarts it at full speed, so velocity jumps at every notch.
2. **Uneven pace.** `stationPose` holds position for ±0.2 around each station and orbits the tree there (`ORBIT_DEG`). It crosses the gap between trees with `smooth(0.2, 0.8)`, peaking at 2.5× the mean speed.
3. **Speed-limited turns.** `limitTurn` caps heading speed at `MAX_TURN_PER_SEC = 1.6`. The heading lags during a crossing, turns at a constant rate, then stops dead.
4. **Short scroll per tree.** `STATION_VH = 45`: one trackpad flick passes several trees.
5. **Browser smooth scroll.** Stroll, keys and jumps use `scrollTo({ behavior: 'smooth' })`. That is a quick dash followed by a stop.

Success means:

- A steady scroll gives a steady walking pace. No input (wheel notches, flicks, keys, drags) produces a visible jolt.
- Every way of travelling ends with the camera at rest, framing a tree, the opening or the clearing.
- Stroll reads as a slow walk: about 7 s between trees, 6 s at each.
- The five touches are present, subtle, and absent under reduced motion.
- No new draw calls. The phone peak stays ≤ 40.

## 2. Scope

In scope:

- the camera path, the camera spring, the gaze, scroll spacing, rest drift
- one travel animator for keys, trail dots, the project list, `orchard:goto`, Stroll and rest drift
- Stroll pacing
- breeze, footsteps, garden path glow, dawn and dusk motes, daydream
- the JavaScript budget raised from 165 KB to 172 KB

Out of scope:

- new sounds (the owner just removed the wind)
- layout changes to the spiral, captions, panels or the dock

## 3. The walk

### 3.1 Camera path

- New module `src/orchard/camera-path.ts`.
- Build the station poses as today (`poseAt` without the orbit term). Pass a centripetal Catmull-Rom spline through the station camera positions, in station order.
- Sample the spline densely and build an arc-length table per segment. Within segment `k`, a fraction `u ∈ [0, 1]` maps to the point at fraction `u` of that segment's length.
- `t` keeps its meaning: integer `t` is a station. Equal steps of `u` inside a segment cover equal distances, within 5%.
- The tree orbit (`ORBIT_DEG`) is removed. The spline's own curvature carries the camera past each tree.
- The clearing's overhead pose stays the last spline point. The final segment rises along the spline.

### 3.2 Gaze

- The look target blends two points:
  - a point on the path ahead: `LOOK_AHEAD = 6` world units further along, in the direction of travel
  - the nearest station's `lookAt`
- The station weight is `w = smoothstep(0.45, 0.1, |t − round(t)|)`: full at a station, zero mid-segment. The view looks along the path while walking and settles on the tree on arrival.
- The heading is eased by a critically damped spring on direction (`GAZE_RATE = 5`). `limitTurn` and `MAX_TURN_PER_SEC` are removed.
- The opening and the clearing keep their own `lookAt` with `w = 1` within 0.45 of them.

### 3.3 Camera spring

- New module `src/orchard/walk-motion.ts`. `t` follows the scroll-derived target through a critically damped spring (`SPRING_RATE = 3.2`).
- Its speed is capped at `MAX_WALK_SPEED = 9` world units per second. The cap converts to `t` units through the current segment's length.
- Velocity is continuous: under a target that steps every 120 ms, the frame-to-frame change in velocity stays below `MAX_ACCEL · dt`.
- `snapNext` and reduced motion still set `t = target` with zero velocity.

### 3.4 Scroll spacing and rest drift

- `STATION_VH` goes from 45 to 100.
- After `REST_DELAY_MS = 450` with no scroll, wheel, touch or drag input, no travel running and no open dialog, the traveller (§3.5) drifts to `nearestStation(target)`. It skips the drift when the gap is under 0.02.
- A touch that is still down never triggers the drift.

### 3.5 One traveller

- New module `src/orchard/travel.ts`. It owns every programmatic scroll. It animates `window.scrollTo({ top, behavior: 'auto' })` each animation frame along an eased curve (sine in-out).
- Its duration is `clamp(gap × PER_STATION_MS, 900, 4000)`, with `PER_STATION_MS = 1400`. Stroll passes its own duration (§4).
- Any wheel, touch, pointer drag or interrupting key (`keyInterrupts`) cancels a running travel. Scroll events the traveller causes itself do not cancel it.
- `gotoStation` uses the traveller. `instant` and reduced motion still jump at once.
- Keys step from the running travel's target when one is running. Otherwise they step from the held station, as today. This replaces the `PendingTarget` stall and slack logic in `walk-input.ts`, which is deleted along with its tests.
- The traveller emits no `orchard:station` events of its own. `reportStation` stays the single source.

## 4. Stroll

- Stroll calls the traveller with `STROLL_WALK_MS = 7000` per step, and `STROLL_DWELL_MS.tree` stays 6000.
- The arrival watchdog grace becomes `STROLL_WALK_MS + 2000`.
- From the clearing, the loop back to the opening stays an instant jump behind the station fade, as today.
- Interruption rules are unchanged: wheel, touch, pointer down or an interrupting key stops Stroll and cancels the travel.

## 5. The five touches

All five are disabled under `prefers-reduced-motion`, except the path glow, which is not motion. All are off in capture renders, so share images and wallpapers stay deterministic.

### 5.1 Breeze (A)

- New module `src/orchard/breeze.ts` (pure).
  - Gusts start every 8–15 s (seeded by time).
  - Each gust is a front that travels across the orchard along a slowly turning direction at 6 world units per second.
  - `gustAt(x, z, nowSec)` returns 0..1.
- One shared GLSL chunk in `materials.ts` displaces a vertex sideways along the gust direction. The amount is `BREEZE_AMPLITUDE (0.35) × gust × (local height / tree height)²`, plus a slow idle sway of 0.05 at the same height factor.
- The chunk is applied to:
  - tree glyphs, branches, and the frost and blossom layers (so they stay attached to their glyphs)
  - fruit, behind a `breeze: true` material option
- Ground, sky, forest, markers and weather do not sway.
- **Autumn leaves:** in autumn, when a gust front passes a visible tree, it spawns 2–4 leaves through the existing `spawnLeaf`, at most once per tree per gust.
- No new draw calls.

### 5.2 Footsteps (B)

- The camera gets a vertical bob of `BOB_HEIGHT = 0.06` (phones 0.04) and a roll of ±0.3°.
- Its phase advances with distance walked: one cycle per `STEP_LENGTH = 1.6` world units. The bob stops when you stop.
- The amplitude scales with `speed / MAX_WALK_SPEED` and eases out over 0.5 s.

### 5.3 Garden path (C)

- The existing ground trail (`ground.ts`, the `PATH_COLOR` layer) gets an `aAlong` attribute: the distance along the path. A walker uniform `uAlong` comes from the camera's position on the spiral.
- Trail points between 0 and `GLOW_AHEAD = 14` units ahead of the walker, in the current direction of travel, brighten up to 2.2×. The brightening fades out at both ends. At rest the glow points toward the next tree.
- No new layer.

### 5.4 Dawn and dusk motes (D)

- At dawn and dusk in every season, `MOTE_SHARE = 0.15` of the weather particles become motes:
  - warm gold
  - near-zero fall
  - slow drift
  - a gentle twinkle
- This uses a per-particle `aMote` attribute in the existing weather layer.
- Summer nights keep their fireflies and summer days their pollen, as today.
- No new layer.

### 5.5 Daydream (E)

- After `DAYDREAM_MS = 60000` without input, the gaze slowly lifts up to 12° into the canopy over 6 s, with a slow yaw drift of ±5°, on a 40 s cycle.
- Any input starts an eased return over 0.6 s.
- It never runs during Stroll, Watch it grow, an open panel or a travel.
- The existing idle sway (`IDLE_MS = 6000`) stays and runs underneath.

## 6. Budgets

- **JavaScript:** `JS_BUDGET` goes from 165 KB to 172 KB gzip (owner approved). Expected cost is 3–5 KB.
- **Phone draw calls:** no change; the peak stays ≤ 40, measured by the existing nursery test.
- **Frame time:** the breeze chunk adds a few ALU ops per vertex. On phones, glyph density is still governed by `quality.ts`.

## 7. Testing

**Unit tests (Vitest):**

- `camera-path`:
  - equal `u` steps give equal distances within 5%
  - integer `t` returns the station pose
  - position is continuous across segment joins
- `walk-motion`:
  - velocity continuity under a stepped target
  - the speed cap holds
  - reduced motion and snap behave as before
  - bob amplitude is zero at rest and grows with speed
- gaze: `w` is 1 at a station and 0 mid-segment; the direction changes continuously
- `travel`:
  - eased progress ends exactly on target
  - a user input cancels the travel; the traveller's own scroll does not
  - the duration is clamped
  - rest drift fires after 450 ms of quiet, never while a touch is down, never under the 0.02 gap
- keys step from a running travel's target
- `breeze`: gusts stay in 0..1, a front moves at the set speed, leaf spawns are at most once per tree per gust
- path glow: `aAlong` is monotonic; the glow window follows the direction of travel
- motes: share and colors at dawn and dusk; none at day or night outside summer rules
- daydream: idle-time state machine; it never starts during Stroll, growth, a panel or a travel

**Browser tests (Playwright):**

- After a burst of wheel notches stops, the camera settles at a station within 3 s, and `data-station` matches it.
- Keys, trail dots and project-list jumps each end at the chosen station.
- Stroll takes about 7 s to reach the next tree and dwells about 6 s there (tolerance ±1.5 s). Interrupting it still stops it.
- Under reduced motion, travel is instant, with no bob and no daydream.
- The existing draw-call, panel, URL and sound suites stay green.

## 8. Risks

- **Rest drift fights the user.** The 450 ms delay and touch-down guard aim to prevent this. If it still feels grabby, raising the delay is a one-constant change.
- **The spline overshoots near the tight inner rings.** Centripetal Catmull-Rom avoids loops; tests pin continuity.
- **Tests depend on the old spacing.** Tests that scroll fixed pixel amounts change with `STATION_VH`; they are updated to use station-based helpers.

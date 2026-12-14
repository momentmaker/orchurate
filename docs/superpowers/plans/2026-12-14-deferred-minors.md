# Deferred Minors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task by task.

**Goal:** Resolve every minor deferred during the spiral journey round, plus the one residual Important, on branch `fix/deferred-minors`.

**Architecture:** Five batches grouped by area, so each batch touches one part of the code. Each item has a source (the ledger task that deferred it), a decision, and what done looks like. Items that need no code change are settled here as rulings, so implementers don't reopen them.

**Tech stack:** Astro 7, Three.js r187, TypeScript, Vitest (node environment), Playwright (projects `webgl` and `no-webgl`).

**Spec:** `docs/superpowers/specs/2026-12-14-orchurate-spiral-journey-design.md`. It is still the authority on behavior, and this plan doesn't change any specified behavior.

## Global Constraints

- **Dependencies:** no new runtime dependencies.
- **Owner rules:**
  - No comments that restate code, and no commented-out code.
  - No floating promises.
  - Explicit return types on exported functions.
  - No `any` and no `@ts-ignore`.
  - Tests use `// #given`, `// #when` and `// #then`, and their names describe the scenario.
  - kebab-case file names, SCREAMING_SNAKE_CASE constants, Americanized English.
- **Every commit:**
  - compiles and passes `npm test` and `npx astro check`
  - ends with the implementing agent's own `Co-Authored-By` line
- **TDD:** every behavior fix starts with a test that fails for the right reason. Record the failing run in your report. A pure refactor needs no new test, but the suite must stay green.
- **Budgets:**
  - JavaScript ≤ 165 KB gzip in total (`npm run check:size`). The margin is about 3.8 KB, so check it after every batch and stay under it by trimming code in the same batch. Never raise the budget.
  - Phone draw calls ≤ 40.
- **Station model:** 0 = opening, 1..N = trees in walk order, N+1 = clearing.
- **Fallback:** the page works without JavaScript or WebGL.
- **Reduced motion:** cuts instead of glides, still weather.
- **Analytics:** commit f3bc991 added the Umami tracker in `src/components/Head.astro`. The tracker records a page view whenever `history.replaceState` or `pushState` changes the URL; `data-exclude-hash` ignores hash-only changes. So any code that rewrites the URL must leave path and query alone unless the visitor actually navigated.
- **Already fixed:** if an item is already fixed on this branch (the final fix wave 293b72e fixed several), confirm it with a test or a reading, and report it as "already fixed".

## Rulings settled in this plan (no code change)

- **R1:** Task 7 "no RED run captured for caption.spec" and Task 9 "no RED run" describe past process, not code. Nothing to change.
- **R2:** Task 1 `walkOrder` non-null assertion. This is handled in Task B as a refactor, not a ruling.
- **R3:** Task 4 aurora drift changed from an x-translation to a y-rotation. A y-rotation is correct for a 360° sky. Keep it, and mention it in the README atmosphere section if one exists (Task E).
- **R4:** Task 9 "the fresh set is computed once per page load". The data is static for a page load, so that is correct. Nothing to change.
- **R5:** Final review: closing a `/p/<id>/` panel now writes `/#id`. That is the walk URL for the tree the visitor is at, and it is consistent with closing any other panel. Keep it.
- **R6:** Task 3 "the clearing tag sits under the Projects panel at 1440". Task 6 collapsed that panel into the index pill. Confirm with a screenshot at 1440×900, station 99, and report.

---

### Task 1: Batch A, chrome and interaction (visitor-facing)

**Files (likely):** `src/styles/global.css`, `src/layouts/OrchardLayout.astro`, `src/ui/stroll.ts`, `src/ui/keys.ts`, `src/ui/index-list.ts`, `src/ui/caption.ts`, `src/ui/caption-layout.ts`, `src/ui/trail.ts`, `src/ui/capture-menu.ts`, and tests under `tests/unit/ui/` and `tests/e2e/`.

Items:

1. **Residual Important (Final):** at 568×320, the phone project sheet (the index list) runs under the dock, so its last entries can't be reached.
   - **Cause:** the `(max-height: 480px)` block in `global.css` (around line 237) applies the laptop list rule to phones too.
   - **Decision:** scope that rule to `(max-height: 480px) and (min-width: 721px)`.
   - **Tests:** an e2e at 568×320 (hasTouch, isMobile) opens the project list and asserts all of these:
     - the last entry's bounding box ends above the dock's top
     - the dock and trail don't overlap each other
     - the last entry can be clicked

     This also closes the Final minor "no e2e at 568×320 for the sheet, dock and trail".
2. **Opening facts line at 568×320 (Task 6):** the facts line overlaps a tree. Move it or shrink it in the 568×320 layout so it clears the canopy. Screenshot station 0 at 568×320 before and after, and describe both.
3. **Stroll stops on any key (Task 10).** Decision: modifier-only keys (`Shift`, `Control`, `Alt`, `Meta`, `CapsLock`) and keys pressed with `metaKey`, `ctrlKey` or `altKey` don't stop Stroll. `Tab` doesn't either, because moving focus isn't navigation. Every other key still stops it, as the spec says.
   - **Tests:** unit tests for the key filter. An e2e shows Shift and Meta+Tab leave Stroll running, while an arrow key stops it.
4. **Stroll dwell (Task 10):** the dwell timer includes smooth-scroll glide time, so lingers are shorter than 6 s / 12 s. Start the dwell when the travel arrives, using the existing station event or scroll-settled signal, not when it starts. Add a unit test with fake timers.
5. **Stroll tidy (Task 10):**
   - de-duplicate `FADE_CLASS` into one shared export
   - make `stop` a const arrow like its neighbors
6. **Stroll tests (Task 10):** add these:
   - an `initStroll` unit test (with an injected window or document as the code allows)
   - a visible-again resume test
   - a reduced-motion test that it cuts rather than glides
   - an Escape-stops test
   - a unit test pinning the toggle off/on wake-lock race: a stop during the pending `request()` releases the lock it resolves to
7. **Keys inside editable targets (Task 3):** the walk's keydown handler ignores `input`, `textarea`, `select` and `[contenteditable]` targets everywhere, not only inside dialogs. Add a unit test or e2e.
8. **Digit keys on phones (Task 6):** digit keys must not focus hidden `data-go` buttons. Only visible buttons count, so check that the element has client rects. Add an `index-list` unit test covering: open, close, digit focus skipping hidden buttons, and Escape.
9. **Expanded index on tablets (Task 6):** cap the expanded index's height so its bottom stays above the trail at tablet widths (721–1024). This holds even with 40 projects. Add an e2e with a long fixture, or a CSS-calculation test if the fixture can't grow.
10. **Caption (Task 5 and Task 7):**
    - **Overlapping fallback:** `placeCaption` falls back to the right and can overlap the canopy when neither side fits. Pick the side with more room. If neither side is clear of the canopy, place the caption above or below it. Add a unit test.
    - **First-reveal flash:** the caption can flash at its default spot for one frame on first reveal. Keep it hidden until its first placement is computed.
    - **Stale links:** hidden links keep stale hrefs. Remove `href` from hidden links, or mark them `aria-hidden` and `tabindex=-1`, so they can't be tabbed to or opened.
    - **Two resolvers:** the trail and the caption resolve the tree differently. Make both use one resolver (station → project).
    - **Announcer test:** extend it to cover a polite live region, one announcement per station change (none on a repeat at the same station), and at least two stations.
11. **Caption fade test (Final):** it checks only the CSS class. Also assert the computed opacity transitions, for example by sampling opacity mid-fade, or by checking that the transition property is non-zero and opacity reaches 1.
12. **Capture menu (Task 16):**
    - Escape and a clean save return focus to the capture button.
    - `button.title` is restored to its default after a choice; never leave a stale title.
    - Add unit tests for close, Escape and focus return, and an e2e for the capped-size path. The capped path is when the requested size exceeds the render limit: the menu stays open and shows the cap message.
13. **Contrast test (Task 6):** it hard-codes the panel color. Read the color from the built CSS (the custom property) instead. Also add the text drawn straight on the canvas, such as the month markers, at its real color on the sky's darkest and lightest backgrounds.
14. **Ruling R6:** take the screenshot and report it.

Finish:
- `npm test`, `npx astro check`, `npm run build`, `npm run check:size` and `npm run test:e2e` all pass
- screenshots at 568×320 and 1440×900 are described in the report

### Task 2: Batch B, walk, camera, scene and URL

**Files (likely):** `src/orchard/spiral.ts`, `src/orchard/walk.ts`, `src/orchard/camera.ts`, `src/orchard/scene.ts`, `src/ui/url-follow.ts`, `src/ui/panels.ts`, and tests.

Items:

1. **walkOrder (Task 1):** refactor away the non-null assertion on `firstCommit`. Use a typed filter (a type-guard predicate) so the sort sees non-optional values.
2. **Tiny-orchard tests (Task 1):**
   - for the 0- and 1-tree cases, assert positions, outward vectors and path are finite
   - add a vault-only case and an all-unplanted case
   - the vault-center test should find its fixture by zone, not hard-code index 7
3. **Camera tests (Task 2):**
   - the no-trees test also checks `lookAt`
   - add a one-tree case
   - replace float `toEqual` in the limitTurn sub-cap test with `toBeCloseTo`
   - add an empty-order walk test
4. **nearestStation(NaN) (Task 2):** return 0 (the opening) for non-finite input. Test it.
5. **A project with id `clearing` (Task 2):** it would collide with the clearing hash. Decision:
   - `#clearing` always means the clearing.
   - The harvest or site build rejects a project id of `clearing` with a descriptive error, at whichever point project ids are validated or loaded.
   - Add a test.
6. **blendPolar (Task 2):** it blends around the world origin. Pass the spiral center explicitly, taken from the clearing station's position, and test with an offset center.
7. **Antipodal turn near vertical (Task 2):** `leanDirection` clamps elevation, so the result is approximate. Investigate first:
   - **If the error is visible** (more than 2° off the cap): fix it, and add a test.
   - **If it isn't:** add a test that pins the actual worst-case error under 2°, and report the measured number.
8. **Station hysteresis (Task 3):** `reportStation` has no hysteresis at x.5. Add a band of ±0.08: the reported station changes only when `t` crosses the midpoint by more than 0.08. Add a unit test that oscillates around 1.5.
9. **Dead CSS (Task 3):** delete `body[data-orchard-out-of-view] .orchard-corner` if it still exists, along with any other `.orchard-corner` rules.
10. **Per-frame allocations (Task 3):** reuse scratch vectors and arrays in `frame`, `updateTags` and `candidates`. No behavior change.
11. **data-draw-calls under reduced motion (Task 3):** refresh `data-draw-calls` after every render, including reduced-motion renders.
12. **hitTest (Task 3):** a behind-camera candidate with r 0 still hits at exactly pixel (0,0). Exclude behind-camera candidates explicitly, before the distance test. Add a regression test for the behind-camera rule.
13. **Wheel (Task 3):** a wheel event that doesn't move the walk must not clear the pending key target. Add a test.
14. **Teardown (Task 3):** register the scene's window listeners with an `AbortController` signal, and expose a `dispose()` that aborts it. Add a unit test or e2e that dispose removes them, using spies on an injected target if the scene is too heavy.
15. **Key after a long travel (Task 3):** after End or Home, a key pressed after 900 ms but before the scroll lands steps from the mid-travel camera station. Decision: the pending target stays valid until the scroll reaches it (or the visitor scrolls by wheel or touch), not for a fixed 900 ms.
    - Extract the step logic into a pure function, `nextTarget(pending, current, direction, now)` or similar.
    - Unit-test it. That turns the old non-discriminating race smoke tests into real tests.
    - Keep the e2e smoke tests.
16. **url-follow (Final and Task 8):**
    - **Query strings:** it drops query strings when it rewrites the URL. Preserve `location.search` on every rewrite. This matters for analytics: stripping `?utm_*` would also log a second page view.
    - **Init write:** it can briefly replace a deep link with `/` if no frame has run within 400 ms. Never write before the first real station report.
    - **Unknown hash:** an unknown hash stays in the address bar at the opening. Replace it with the clean opening URL (path plus search, no hash).
    - **Junk-hash e2e:** make it load the page fresh with the junk hash (`page.goto('/#%%%junk')`), and assert it lands at the opening after the first load.
    - **Tests:** unit tests for each.

Finish:
- `npm test`, `npx astro check`, `npm run build`, `npm run check:size` and `npm run test:e2e` all pass

### Task 3: Batch C, sky, weather, markers, sap, seed bed and growth

**Files (likely):**
- `src/orchard/atmosphere-view.ts`, `weather.ts`, `weather-view.ts`
- `markers-view.ts`, `sap.ts`, `sap-view.ts`, `life.ts`
- `nursery.ts`, `nursery-view.ts`
- `growth.ts`, `grow-view.ts`, `season-view.ts`
- `capture.ts`, `capture-mode.ts`
- and tests

Items:

1. **Ring tests (Task 4):** replace the near-tautological count test, add the missing `#given`, and add a z-follow test and a ring-gap test.
2. **Forest size (Task 4):** cap the forest tree count, so its point total stays ≤ 12,000 however large the orchard gets. Add a test with a large orchard.
3. **Moon (Task 4):** `moonHolder.lookAt` uses world coordinates while the layer follows the camera. Orient it in the layer's own coordinates.
4. **Helpers (Task 5):**
   - `moonPhaseName(NaN)` returns the first phase name instead of undefined
   - `isFresh` treats future commits like `lastTended` does (clamped to now, so fresh)
   - test both
5. **Fresh sap (Task 9):**
   - the halving appears twice; put it in one helper used by both `ensure` and `sapDelay`
   - marker `uSize 0.6` becomes a named constant
   - add tests for the label direction at three stations (the first tree, a middle tree and the last tree)
   - add a test for the fresh flag's wiring in `sap-view`
6. **Weather (Task 11):**
   - particles beyond the draw range keep stale positions: when the thinning changes, re-seed the newly included particles
   - merge the two `onFrame` hooks into one
   - make the wrap cylindrical, around the camera's vertical axis, instead of square
   - add a weather-view unit test
   - make the reduced-motion e2e discriminating, by asserting particle positions don't change between two frames under reduced motion
   - test that `apply` is idempotent
7. **Captures (Final):** month markers no longer appear in share images or wallpapers; weather stays. Hide the markers layer in capture mode and during wallpaper capture, and add a test.
8. **Seed bed (Task 17):**
   - **Hidden during Watch it grow:** seeds stay visible during the replay. Hide them during the replay and reveal them when the clearing is reached, either with an aBirth after the last tree or by toggling the layer. Add an e2e or unit test.
   - **Bucket test:** add a unit test for `bucketPoints` pairing and thinning.
   - **Draw calls:** verify the draw-call budget with synthetic seeds by injecting 60 fixture seeds in a test build or e2e. Assert phone draw calls ≤ 40 at the clearing (844×390) and at a tree, and report the numbers.
9. **Grow (Task 15):**
   - add a per-run token, so stop-then-start during the detail load can't run two replay chains; test it with a deferred detail load
   - a season layer added mid-replay must follow the grow uniform
   - extend the grow e2e tests to cover restore after the replay ends and cancel during load
   - remove the non-null assertion on `find` in `prepare`
10. **Tree builder (Task 14):** add a dedicated tree-builder test for the loop change, a large file list that doesn't crash, and for NaN or ±Infinity births being treated as unknown.

Finish:
- `npm test`, `npx astro check`, `npm run build`, `npm run check:size`, `npm run capture:og` and `npm run test:e2e` all pass
- report phone draw calls with seeds

### Task 4: Batch D, sound

**Files (likely):** `src/sound/voice.ts`, `src/sound/voices.ts`, `src/sound/engine.ts`, and tests.

Items:

1. **Stable timbre (Task 12):** make the language fallback `rng()` draw unconditional, so `fmRatio` jitter doesn't shift when a repo gains or loses a detected language. Add a test that two repos differing only in language keep the same jitter draw positions. Some tests have only `#then`; give them `#given` and `#when`.
2. **voiceMix (Task 12):** its level steps at t = 0.5 and at the clearing edge. Make the curve continuous by easing across those points, and add a continuity test (no jump bigger than 0.05 for a Δt of 0.01).
3. **Player (Task 13):**
   - **Abrupt tail:** a voice dropped from the mix stops scheduling at once while its gain fades. Keep scheduling until its fade completes, then stop.
   - **Stale restore level:** sprout's delayed restore uses a stale level; read the current target level at restore time.
   - **Catch-up bound:** after a long stall (tab hidden, slow frame), skip notes whose time is already more than 0.25 s in the past instead of playing a burst.
   - **Injected window:** the player uses the global `window`; inject it like the other modules.
   - **Polling while silent:** `attachVoices` runs every 250 ms even with sound off or the tab hidden. Don't poll while sound is off or `document.hidden` is true; resume when either changes.
4. **Tests (Task 13):**
   - unit tests for `voices.ts` with a fake AudioContext (scheduling, the catch-up bound, the fade tail, polling only when on and visible)
   - the "sound on at a tree" e2e also asserts that at least one voice is active, through a test hook such as a `data-voices` count on body if one exists. Add one only if it costs under 100 bytes gzip.

Finish:
- `npm test`, `npx astro check`, `npm run build`, `npm run check:size` and `npm run test:e2e` all pass

### Task 5: Batch E, harvest, test style, docs, budgets and share image

**Files (likely):**
- `harvest/history.ts`, `harvest/tree-builder.ts` (or wherever `parseGitLog` and the leaf logic live)
- `tests/unit/test-style.test.ts`, `tests/unit/**/anomaly.test.ts`, `tests/unit/**/guestbook.test.ts`, `tests/e2e/*.spec.ts`
- `README.md`, `scripts/budgets.ts`, the budgets test, `scripts/capture-og.ts`

Items:

1. **parseGitLog (Task 14):**
   - remove the duplicated `if (index !== undefined)`
   - simplify the leaf-branch return
   - files on internal tree nodes are counted instead of ignored; add a test
2. **Style-test parser (Task 18):**
   - the brace counter skips strings, template literals, regex literals and comments
   - the `=>` search is scoped to the test's own call
   - a non-literal title fails loudly instead of being skipped
   - unit-test each parser change with small inline fixtures
3. **Labels (Task 18):** relabel `anomaly.test.ts:40` and `guestbook.test.ts:109`, where setup is labeled `#when`. Then fix e2e tests that act after `#then`: move the action into `#when`, or split the test. Heavy `#when` blocks: split only where a test checks two behaviors.
4. **README (Task 19):**
   - "oldest on the outside" becomes accurate: grove trees run oldest outside; the seed vault sits outermost and seedlings innermost
   - restore the mentions of `/p/<id>/`, the sitemap and `llms.txt`
   - mention the analytics: Umami, page views only, hashes ignored
3a. **Budget test (Task 19):** the budgets test imports `JS_BUDGET` instead of hard-coding 165.0 KB.
5. **Home share image (Task 19 and Final):** `home.png` is sparse, and the clearing card covers part of the spiral. Decision:
   - capture the home share image from a high pose that frames the whole spiral, using the clearing pose or a dedicated capture pose
   - hide the clearing card and other chrome in capture
   - run `npm run capture:og`, view the new `home.png`, and describe it in the report
   - it must show most of the spiral and fill the frame
6. **JS margin:** report the final total against 165 KB.

Finish:
- `npm test`, `npx astro check`, `npm run build`, `npm run check:size`, `npm run capture:og` and `npm run test:e2e` all pass

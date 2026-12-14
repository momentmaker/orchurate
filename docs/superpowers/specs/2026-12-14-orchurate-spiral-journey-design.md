# orchurate: the spiral journey

Status: draft for owner review · 2026-12-14
Builds on: `2026-12-13-orchurate-orchard-v1-design.md` and `2026-12-13-orchurate-identity-atmosphere-extras-design.md` (both shipped).

## 1. Intent

The owner wants the whole page to be the orchard. Today the orchard is a scroll section with an "All projects" document underneath it. That document goes away. The scroll becomes one walk through a 3D orchard, which ends in a clearing that holds what the document used to say.

What the owner said and approved:

- "all of it should just be the orchard … when the user scrolls it should just be in the orchard itself", optimized for laptop and phone.
- Approved the three-moment layout (opening, walk, clearing) from the mockups, with a caption card for the nearest tree and a bottom dock on phones.
- Chose the **spiral of time**: trees stand on a spiral in planting order, oldest on the outer ring and newest near the center, and the path winds inward to a clearing at the center.
- Wants all seven extras: the timeline path, Stroll mode, weather by season, the URL following the walk, "last tended", tree voices, and "Watch it grow".
- Wants tree voices generated from a hash of the repo.
- Agreed to the minors recommended from the last round's ledger (§12).

Success means three things:

- A visitor on a phone or a laptop scrolls from the title to the clearing without ever leaving the scene.
- Every project's real site is still one tap away at every point of the walk.
- The page keeps working for visitors without JavaScript or WebGL, and for search engines.

## 2. Scope

In scope:

- spiral layout and camera
- the opening, the walk and the clearing
- new page chrome (dock, project index, trail)
- caption cards
- the URL following the walk
- "last tended"
- timeline markers
- Stroll mode
- weather
- tree voices
- Watch it grow
- the chosen minors
- recapturing every share image

Out of scope:

- free-roam camera controls
- gyroscope look on phones
- exporting a video of Watch it grow
- any server component

## 3. The spiral layout

- **Order.** Grove trees are ordered by `firstCommit.t`, oldest first. Seedlings (no first commit yet) come last, nearest the center.
- **Shape.** Trees stand beside an inward Archimedean spiral of about 1.75 turns in the XZ plane:
  - The outer radius is sized so neighboring trees never overlap.
  - The inner radius leaves room for the clearing.
  - Trees are evenly spaced along the spiral's arc length by order, not by date, so trees planted in the same week don't bunch up.
  - Trees stand on the spiral. The drawn path runs just outside them, on the camera's side, so the path and its month markers sit in the foreground of each view.
- **Seed vault.** Vault trees (other people's projects) stand apart in a small violet grove outside the spiral, at the entrance. The walk passes them first, then joins the outer ring. Their dates are not part of the timeline.
- **Clearing.** The clearing is the spiral's center. The nursery bed of guestbook seeds moves from the old "edge before the first tree" into the clearing.
- **Distant forest.** It now rings the full horizon (360°), because the camera turns.
- **Fog.** Fog is radial around the orchard.
- **Sky.** The moon and the aurora stay fixed in world space, so they move across the view as the camera turns.

`layoutPath` is replaced by a pure `layoutSpiral(projects) → { positions, path, vaultCenter, clearing }`. `path` is a sampled curve the camera follows. Positions are deterministic for a given overview.

## 4. The camera

Scroll progress `p ∈ [0, 1]` maps to a sequence of **stations**:

1. **Opening.** The camera stands outside the spiral, pulled back and slightly raised, looking in. The first tree sits off to one side, so the title has open sky.
2. **One station per tree, in walk order.** As `p` passes a tree, the camera follows the path and swings through a partial orbit of about 40° around the tree. The parallax shows the point cloud as a 3D object. The look target eases from tree to tree.
3. **Clearing.** The camera rises and turns to look down over the center. The final pose looks down steeply (about 60° below the horizon), far enough back that the whole spiral is in view on any screen shape. The sky is out of frame here; the spiral's shape is the reveal.

Rules:

- **Pure pose.** The camera pose is a pure function `stationPose(p, layout, viewport)`. Smoothing stays exponential, as today.
- **Turn rate.** Yaw and pitch rates are capped, so fast scrolling never whips the view. The cap is a named constant, tested.
- **Pointer look (laptop only).** The camera leans toward the pointer by at most ±3° yaw and ±2° pitch, eased. It is off on touch devices and under reduced motion.
- **Reduced motion.** No orbits and no rise. The camera moves between stations with a short cross-fade (opacity dip on the canvas) instead of sweeping.
- **Phone framing.** On a portrait viewport the camera distance scales up so the whole tree fits. This is the existing `distanceScale` idea, now applied per station.
- **Scroll length.** It scales with the number of stations, so each tree gets the same scroll distance.

## 5. The page (chrome)

The "All projects" section and the footer are no longer shown while the orchard runs.

- **Opening.**
  - The wordmark is large, with the lede and a short facts line, for example "8 projects · 1 seed vault · the sky tonight: waxing crescent". The facts come from the overview and the moon state.
  - A "scroll to walk in ↓" hint is shown.
  - Once scrolling starts, all of this shrinks into a small wordmark in the top-left corner.
- **Project index.**
  - **Laptop:** a "Projects · 8 ▾" pill at the top right. It opens on click or hover into the existing list (number, name, kind, Visit, GitHub) and closes on Escape or an outside click. It starts open on the opening screen and collapses once the walk begins.
  - **Phone:** a bottom sheet opened from the dock.
  - In both cases, choosing a project travels to its station.
- **Dock.**
  - **Laptop:** bottom left: Plant a seed · Capture · Sound · Stroll.
  - **Phone:** one bottom bar: Projects · Capture · Sound · Stroll. Plant a seed lives in the clearing card on phones.
  - Nothing else is pinned over the trees on phones.
- **Trail.** One dot per tree plus ⌂ for the clearing, at the bottom center on a laptop and top right on a phone. The current dot glows, and passed dots dim. Dots are buttons that travel to their station.
- **Tags.** Small labels stay over the other visible trees. They are clamped inside the viewport and kept clear of the wordmark and the dock. This fixes today's label sliding under the header.
- **Live region.** When the nearest tree changes, its name is announced politely, at most once per station.

### 5.1 Caption card

The nearest tree's card shows:

- name and kind
- tagline
- **Visit site ↗**, or "Coming soon"
- GitHub
- "last tended …"
- More ›, which opens the existing full panel

Placement and behavior:

- **Laptop:** the card sits beside the tree's projected screen position, with a faint leader line. It flips sides to stay in the viewport and avoids the dock and the index.
- **Phone:** the card docks above the dock bar and changes as you pass each tree.
- The card cross-fades between trees. It hides during the opening, and in the clearing the clearing card takes its place.
- Its links are real anchors, reachable by keyboard in reading order.

### 5.2 Clearing card

The clearing card replaces the old document and footer. It holds:

- the "What is orchurate?" text (`WHAT_IS`)
- one line on how it works
- **Plant a seed**, with the live seed count when the guestbook is on
- **Watch it grow** (§10)
- credits: Grown by momentmaker · source · MIT
- the ✦ Anomaly link, when unlocked
- "↑ Back to the first tree"

### 5.3 Without the orchard

When the orchard can't run (no JavaScript, no WebGL, or startup failed), the page shows today's plain list, guestbook list and footer, unchanged. When the orchard runs, they are `display: none`. The skip link points to the project index. Search engines keep the `/p/<id>/` pages, structured data, sitemap and `llms.txt`.

## 6. The URL follows the walk

- When the nearest station changes, `history.replaceState` sets the URL:
  - `/#<id>` for a tree
  - `/` for the opening
  - `/#clearing` for the clearing

  Changes are debounced to about 400 ms. There are no new history entries, so Back still leaves the site.
- On load, `#<id>`, `/p/<id>/` and `#clearing` all start the walk at that station, with no animation. This reuses the focus-on-start path fixed in the last round.
- Opening a panel keeps its existing `#<id>` behavior. The two agree because both name the same tree.

## 7. Timeline and "last tended"

- **Month markers.** They glow faintly in the ground beside the path at each tree, written in glyphs ("· Jun 2026 ·"). A marker is drawn only when the month differs from the previous tree's. The clearing is marked "· today ·".
- **Last tended.** "last tended" is the newest commit's time as a relative phrase: today, yesterday, N days ago, N weeks ago, N months ago. It is computed in the browser from the visitor's clock. Seedlings show "germinating".
- **Fresh sap.** Trees with a commit in the last 7 days pulse sap twice as often, so the active projects look alive.

## 8. Stroll mode

- A Stroll button in the dock walks the orchard automatically:
  - It moves station to station and dwells about 6 s at each tree, with the caption card shown.
  - It rests about 12 s in the clearing.
  - Then it fades to the opening and loops.
- Any wheel, touch, key or dock press hands control back. Escape stops it.
- The button shows its state (`aria-pressed`).
- While strolling, it requests a Screen Wake Lock where supported and releases it when stopped.
- Under reduced motion, it uses the cross-fades from §4.
- Stroll drives the same scroll position that a visitor's scroll does. The URL and trail follow it, and so does sound.

## 9. Weather

Glyph particles fall through the air around the camera. This adds to the existing canopy effects (spring blossom, autumn drift, winter frost) rather than replacing them.

| Season | Weather |
|---|---|
| Winter | snow: `*` and `·` in pale blue-white, slow and swaying |
| Spring | petals: pink `·` and `*`, drifting sideways |
| Summer | fireflies: amber dots that blink low over the ground, only at dusk and night; by day, sparse pollen |
| Autumn | leaves: amber and rose glyphs that tumble and spin as they fall |

- Particles live in a cylinder that follows the camera and wraps vertically, so the count stays constant. That is one draw call.
- **Counts:**
  - laptop: 600
  - phone: 200
  - reduced motion: still particles with no fall, or none for fireflies
- The quality controller's density thins weather first, before trees.
- Glyphs must be in the charset, and the harvest adds them, as it does the Anomaly's `✦`.

## 10. Watch it grow

- **The button.** "Watch it grow" in the clearing card replays the orchard growing from bare ground over about 15 s, while the camera holds the top-down clearing view.
- **The timeline.** It runs from the earliest grove planting to today. A month label ticks in the clearing card. Sound, if on, plays each tree's voice as it sprouts.
- **Trees.** Each tree appears at its `firstCommit`. Each file's glyphs appear at that file's birth, which is the earliest commit whose `f` includes the file. Files no commit touches are born with the tree.
- **Branches.** Branches extend as their first file appears.
- **No new harvest data.** It needs every tree's detail file (the per-commit `f` lists already harvested). Details load lazily when the button is pressed, and the card shows progress while they load.
- **Rendering.** A per-point birth-time attribute is compared with a `uGrowTime` uniform in the shader, so the replay costs nothing per frame beyond the uniform.
- **Controls.** Pressing again or scrolling ends the replay and restores the full orchard.
- **Reduced motion.** It plays as 5 stills, cross-faded.
- **Vault trees** grow too, using their own dates, but stay visually apart in their grove.

## 11. Tree voices

When sound is on, the nearest tree hums. Every voice is generated from data.

### Identity (stable)

A PRNG seeded with `hashString(repo id)` picks:

- **pitch:** a root degree and a 4–6 note melodic cell within the shared pentatonic scale
- **rhythm:** a Euclidean rhythm E(k, n) with n ∈ {8, 12, 16}, and a register
- **timbre:** waveform mix, FM ratio and depth, filter cutoff and Q, attack and decay

The same tree always sounds the same.

### Variation (follows the code)

- **Latest commit:** a hash of the newest commit's time and message rotates the rhythm and permutes the melodic cell, so the tune shifts with each push.
- **Data:**
  - more commits in the last 90 days → higher k (busier)
  - more files → lower register
  - recent activity → brighter filter
  - language → instrument family (the existing language degrees become timbre presets)

### Harmony

- All voices use the shared pentatonic scale and a shared base pulse (72 BPM), subdivided, so any two voices blend in key and in time.

### Space

- Each voice pans with the tree's horizontal screen position (StereoPanner) and fades with camera distance.
- At most the 2 nearest voices sound at once.
- Voices cross-fade over about 1.5 s as you walk.

### Clearing

- In the clearing, every voice plays together very quietly: the orchard's chord.

### Engine and testing

- The existing ambient bed (hum, air, birds, insects, sap notes) continues under the voices.
- Voice parameters come from a pure `voiceFor(project, now)` function, which is unit-tested for determinism, range and scale membership.
- The engine follows the gesture-gated start rules from the last round.

## 12. Minors carried into this round

1. **Sound:**
   - Reset the scroll baseline when sound starts, so it doesn't open with a gust.
   - The first "off" click must not create an audio context.
2. **Capture:**
   - Include `MAX_VIEWPORT_DIMS` in the size cap.
   - Check framebuffer completeness, and report failure instead of saving a black PNG.
   - The menu closes after a choice and on Escape.
3. **Nursery:**
   - No seed tag while drag-scrolling.
   - Guard `seedScale` against unparseable dates.
   - Drop empty-text seeds in `toSeeds`.
4. **Data:** `overview.json` carries only the newest 60 seeds.
5. **Nursery cost:** merge the seed Points into one geometry per material, and include it in density thinning.
6. **llms.txt:** don't print the "Seed vault" heading when there are no vault projects.
7. **Share-image capture:**
   - Stop on `data-capture-error`.
   - The detail loader's `null` path also signals failure.
8. **Tests:** add #given/#when/#then markers to the existing tests that lack them.

Two guestbook minors no longer apply, because the plain list is hidden while the orchard runs: the guestbook-list overflow and the link spacing.

## 13. Share images and capture

- `/capture/?id=<id>` frames a tree with its walk station pose.
- The home share image (`home`) uses the clearing's top-down view, showing the whole spiral.
- All share images are recaptured in CI as today.
- **Wallpapers** use the current camera pose wherever the visitor is.
- **"Plain text" capture** keeps working from the current view.

## 14. Performance

- **Budgets:**
  - The phone glyph budget and the frame-rate targets stay as they are.
  - From a curving path, more trees are in view at once, so the density controller's starting density is re-derived from the visible count rather than the total.
- **Draw-call ceiling:** 40 on phones, including trees, sap, sky layers, the merged nursery and weather.
- **Bundle:** the gzipped JS budget rises by at most 15 KB over today's figure. The size check enforces the new number.
- **Data:** detail files load on demand, as today. Watch it grow loads them all only when asked.

## 15. Accessibility

- **Keyboard:**
  - ← and → move station to station.
  - Digits 1–9 jump to trees (existing).
  - Home goes to the opening and End to the clearing.
  - Escape closes the index, the menus and Stroll.
- **Focus:**
  - Focus order is wordmark → index → caption card → dock → trail.
  - The caption card's links are in that order when it is shown.
- **Reduced motion** is honored by the camera (§4), Stroll (§8), weather (§9) and Watch it grow (§10).
- **Contrast:** all chrome text meets WCAG AA against the panel background.

## 16. Failure behavior

- WebGL lost or startup failed → the plain page (§5.3).
- A detail file fails to load → that tree keeps its overview canopy. Watch it grow skips that tree's file births and grows it whole at its planting date.
- Audio fails → the sound toggle returns to off with a console warning (existing pattern).
- Wake lock refused → Stroll runs without it.

## 17. Testing

- **Unit:**
  - `layoutSpiral`: ordering, spacing, no overlaps, vault placement, determinism
  - `stationPose`: continuity across stations, turn-rate cap, reduced-motion stations
  - progress ↔ station mapping
  - month markers
  - relative time
  - fresh-sap rule
  - weather selection by season and phase
  - file birth times from commits
  - `voiceFor`: determinism, scale membership, ranges, Euclidean patterns
  - URL ↔ station mapping
  - every minor in §12
- **Browser (Playwright, webgl and no-webgl projects):**
  - The opening shows the title, and scrolling shrinks it.
  - The caption card shows the nearest tree with working Visit/GitHub links, on a laptop and on an iPhone-size viewport.
  - The URL follows the walk without adding history entries.
  - `/#id`, `/p/<id>/` and `/#clearing` land at their stations.
  - The trail and the index travel to stations.
  - Stroll starts, advances, and stops on input.
  - The clearing card shows its contents.
  - Watch it grow runs and restores the orchard.
  - With no WebGL, the plain list and footer show and the dock is absent.
  - On phones, nothing horizontal overflows and no chrome covers the caption card.
- **Owner checks at launch:**
  - Listen to the voices and the clearing chord.
  - Watch Stroll for a full loop on a laptop and a phone.

## 18. Delivery

One branch, built in this order, each stage green before the next:

1. spiral layout and stations camera
2. chrome, caption card, clearing card and the hidden plain list
3. URL, timeline markers and last tended
4. Stroll mode
5. weather
6. tree voices
7. Watch it grow
8. minors
9. share-image recapture

There is a final whole-branch review before merge. Launch (merge, push, deploy watch, production checks) happens only with the owner's go-ahead.

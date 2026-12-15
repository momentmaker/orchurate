# orchurate: a color for every tree, and six delights

Status: approved in conversation, written for owner review · 2026-12-15
Builds on: `2026-12-15-orchurate-github-profile-design.md` (shipped).

## 1. Intent

The owner wants the orchard to show only their own work, with each tree in its own color, plus six touches that make it more spectacular. Every change appears on both the site and the GitHub profile images.

The owner approved, in conversation:

- Removing `EveryInc/compound-engineering-plugin`, the only tree that isn't theirs, from the whole orchard.
- Colors by **golden spacing in planting order** (option B of three mockups).
- Six touches, on both surfaces: night glow, growing in, commit sparks, a shooting star on release days, tree birthdays, and color everywhere on the site.
- Dropping a seventh idea, a constellation in the night sky.
- Raising `JS_BUDGET` from 172 KB to 180 KB gzip.

Success means:

- Each tree has a distinct color, the same on the site and the profile.
- Adding a project never changes an older tree's color.
- Each touch appears only when its data or date calls for it.
- Under reduced motion each touch is still visible, but nothing moves.
- Share-image captures are unchanged by any of it.
- The phone draw-call peak stays at or under 40.
- The size budgets hold: JS at 180 KB, profile images at their current budgets.

## 2. Scope

In scope:

- Removing the plugin entry.
- One shared pure module for tree traits.
- Per-tree color on the tree glyphs, branches, ground trail, falling leaves, sap pulses, captions, tags and project panel.
- The six touches on the site and in the profile SVGs.
- The birthday item in the weekly line.
- The JS budget change.

Out of scope:

- The constellation (dropped).
- New sounds.
- Layout changes to the spiral, captions, panels or the dock.
- Removing the seed-vault code. It stays in place, unused, for any future outside project.

## 3. Removing the plugin

- Delete the `compound-engineering-plugin` entry from `projects.yaml`. Nothing else changes in code.
- Consequences to expect, not to fix:
  - The anomaly moves. It is the first visible character of the oldest first commit, so it moves from the plugin's `I` to pancakemaker's first commit. `/anomaly/` and the profile README's easter egg follow on their own.
  - The "· 1 seed vault" fact disappears, and the walk ends without a vault.
  - The profile tile grid has 7 tiles, so its last row holds one tile.
  - `dist/data/compound-engineering-plugin.json` is no longer written.
- Tests that use the real `projects.yaml` and expect 8 projects or a vault tree are updated to the new count. Fixtures that test vault behavior keep their own vault entries.

## 4. Tree traits (shared)

New pure module `src/orchard/tree-traits.ts`, used by both the site and `src/profile/`.

### 4.1 Planting order

- Projects with a `firstCommit` are sorted by `firstCommit.t` ascending, with ties broken by id.
- Projects without one (seedlings) follow, sorted by id.
- Index `i` is the position in that order.

### 4.2 Hue

- `HUE_FROM = 172`, `HUE_SPAN = 128` (teal to violet-pink).
- `GOLDEN = 0.6180339887`.
- `hue(i) = HUE_FROM + HUE_SPAN × frac(i × GOLDEN)`.
- `treeColor(i) = hsl(hue(i), 100%, 74%)`, as a 24-bit integer. `treeNear(i) = mixColor(treeColor(i), 0xffffff, 0.8)` takes the place of `groveNear`.
- `treeHues(projects): Map<string, number>` maps id to `treeColor`.
- A new project with a later first commit is appended at the end of the order, so no existing color changes. A project whose first commit is older than existing ones would shift colors; that is accepted.
- The vault zone, if used again, keeps `PALETTE.vault` and skips the golden spacing. Vault projects take no index.

### 4.3 Dates

All "today" checks use **UTC** on both the site and the profile.

- `ageOn(project, date)`: whole years since `firstCommit` in UTC, or `null` without a first commit.
- `isBirthday(project, date)`:
  - the UTC month and day of `date` equal those of `firstCommit`
  - `ageOn ≥ 1`
  - a Feb 29 first commit celebrates on Feb 28 in non-leap years
- `RECENT_DAYS = 7`.
- `recentCommits(project, now)`: overview commits with `now − 7 days < t ≤ now`.
- `sparkCount(project, now) = min(SPARK_MAX = 10, ceil(1.4 × √recentCommits))`.
  - Overview commits are capped at 50, so busy trees saturate at 10 regardless.
- `RELEASE_HOURS = 24`.
- `releasedWithin(projects, now)`: true when any release's `date` is within the 24 hours before `now`. Releases dated in the future count as not released.

### 4.4 Birthday color

- `BIRTHDAY_GOLD = 0.55`.
- On a birthday, the tree's far color is mixed toward `PALETTE.gold` by 0.55, after the season tint is applied.

## 5. The touches

| Touch | When | Profile (SVG) | Site (3D) |
|---|---|---|---|
| Color | always | Tree glyphs and branches use the tree's color; tile names too | §6.1 |
| Glow | always (strong at night) | A radial-gradient halo behind each canopy | One shared halo layer |
| Growing in | each profile view; first site visit per session | Trees rise in planting order | Watch it grow, compressed |
| Sparks | commits in the last 7 days | Motes drift up from the canopy | One shared spark pool |
| Shooting star | a release in the last 24 hours | A streak every 16 s | A streak across the dome |
| Birthday | first-commit anniversary, age ≥ 1 | Gold tint, ✿ blossoms, weekly-line item | Gold tint, gold motes, caption and panel line |

### 5.1 Glow

- **Profile:**
  - One `radialGradient` per tree, in its (season- and birthday-mixed) color.
  - The halo is an ellipse centered at `0.62 × height` up the tree, with `rx = 1.25 × max(radius, 1.5) × scale` and `ry = 0.5 × height × scale`.
  - Peak stop opacity is `HALO_NIGHT = 0.32` at night and `HALO_DAY = 0.14` by day.
  - The halo breathes between 0.75 and 1 opacity over 7 s, alternating.
- **Site:**
  - One `Points` layer with one soft disc per tree, behind the canopy, sized to the canopy, in a per-point color.
  - It uses additive blending, with strength from `uSky` (stronger at night).
  - The breathing runs on `uTime`.
  - It is hidden while Watch it grow runs until its tree is born.

### 5.2 Growing in

- **Profile:**
  - Each tree and its halo sit in a `.grow` group, scaled from (0.02, 0) to full at the tree's base over 1.4 s.
  - The delay is `0.25 + 0.35 × walkIndex` seconds, so the trees rise in walk order, left to right.
  - It plays once per image load; the breeze runs inside it.
- **Site:**
  - It plays when the page opens at the opening station, with no station in the URL, on the first visit in a browser session (sessionStorage key `orchurate:grown-in`).
  - It reuses the growth mechanism: `setBirths` from overview data only, and a `uGrow` ramp over `INTRO_MS = 4000`.
  - It does not jump to the clearing and does not load details.
  - Any wheel, touch, key or pointer input ends it at once at full growth.
  - It never plays under reduced motion, in capture mode, or when the URL names a station.

### 5.3 Sparks

- **Color:** the tree's color mixed 45% toward white. On a birthday, gold.
- **Profile:**
  - Circles of radius 1.8 at seeded glyph positions in the canopy.
  - Each rises 70 px and fades, with a 4–8 s duration and a 2–8 s delay, looping.
- **Site:**
  - One shared `Points` pool. Each particle carries its origin, color and phase, and rises in the vertex shader on `uTime`.
  - The total is capped at `SPARKS_PHONE = 30` on phones and 80 elsewhere, divided in walk order.
  - On a birthday, the tree adds a burst of 12 gold motes from the same pool.

### 5.4 Shooting star

- **Profile:**
  - A short gradient streak with a bright head.
  - It crosses the upper sky on a 16 s cycle and is visible for about 1.1 s of it, first at 5 s.
  - It appears in both the night and day images.
- **Site:**
  - A short streak on the sky dome.
  - Every 20–30 s, seeded, it crosses a random arc above the horizon.
  - It is created only when `releasedWithin` is true at load, and it is checked again on the existing 60 s atmosphere tick.
  - Strength follows the star alpha for the sky phase, so it is faint by day.

### 5.5 Birthdays

- **Profile:**
  - The tree is tinted gold (§4.4).
  - 14 seeded `✿` glyphs in `PALETTE.gold` are placed at canopy glyph positions.
  - The tile caption adds "turns N today" in gold in place of the fruit line.
- **Weekly line:**
  - Each birthday tree adds `<name> turns <N> today` as the **first** items.
  - Birthdays count toward the 3-item cap, ahead of sprouted and growth items.
  - The seeds item is still kept when present.
- **Site:**
  - The tree is tinted gold, and the spark pool adds gold motes (§5.3).
  - The caption's tended line reads `turns N today · last tended …`.
  - The project panel shows the same text.

## 6. Site specifics

### 6.1 Color everywhere

- `tree-view.ts`:
  - `baseFar` and `baseNear` come from `treeHues` (§4.2) for grove trees.
  - Branches use `baseFar`.
  - `season-view.ts` keeps mixing from `view.baseFar` and `view.baseNear`, then applies the birthday gold.
- **Ground trail:**
  - The `PATH_COLOR` layer gains a per-point color attribute.
  - Each trail point takes the color of the nearest tree along the walk, mixed 50% with `PATH_COLOR`.
  - The path glow keeps working on top.
- **Falling leaves:** the shared leaf pool gains a per-particle color, the color of the tree that dropped the leaf. It stays one draw call.
- **Sap pulses:** the message glyphs and the `aBoost` flare use amber mixed 40% toward the tree's color.
- **CSS:**
  - Captions, tags and the panel set `--tree` to the tree's color as an inline style.
  - `.caption-name`, `.tag` borders and `.panel h2` use `var(--tree, <current cyan>)`.
- **Unchanged:** fruit (amber), the anomaly glyph (gold), markers, weather and season particles keep their colors.

### 6.2 Budgets

- **Draw calls:**
  - New: halo layer +1, spark pool +1, shooting star +1 (on release days only).
  - Before adding layers, the implementation measures today's phone peak with the existing walk test.
  - If the peak plus 3 exceeds 40, the shooting star becomes particles in the spark pool instead of its own object.
- **JavaScript:** `JS_BUDGET` goes from 172 KB to 180 KB gzip. Expected cost is 5–7 KB.
- **Profile sizes:** about +10 KB on the banner (250 KB today, 350 KB budget). Tiles and rings stay well under their budgets.

### 6.3 Reduced motion and capture

- **Reduced motion:**
  - Halos, sparks and the birthday bloom are drawn static.
  - The shooting star and grow-in never play.
  - The profile's existing `prefers-reduced-motion` rule stops every CSS animation. Sparks then show at their start positions, and the shooting star stays hidden, because its resting keyframe is opacity 0.
- **Capture mode:** none of the touches are drawn. Tree colors do apply, so share images show the new colors.

## 7. Testing

### Unit (Vitest)

- `tree-traits`:
  - planting order, including seedlings and ties
  - hues are distinct and inside the band
  - appending a newer project leaves existing colors unchanged
  - `isBirthday`: same day, the age ≥ 1 rule, the Feb 29 → Feb 28 rule, and the UTC boundary
  - `sparkCount`: 0, 1, 50, and the cap
  - `releasedWithin`: the 24 h edge and future dates
- Profile SVGs:
  - halo present, with night and day opacities
  - `.grow` delays in walk order
  - the spark count per tree
  - the shooting star only when `releasedWithin`
  - the birthday tint, ✿ count and tile caption
  - well-formed XML and size budgets as today
- `week`:
  - a birthday item comes first and counts toward the cap
  - the seeds item is still kept
- Site pure pieces:
  - trail point colors come from the nearest tree
  - the spark pool's allocation stays under the phone and laptop caps
  - the grow-in decision skips a deep link, reduced motion, capture, and a session that already grew

### Browser (Playwright)

- Grow-in:
  - plays on a fresh session at the opening, and the trees are fully grown within 5 s
  - doesn't play on a reload in the same session or on `?station=` links
  - any input finishes it
- The phone draw-call peak stays ≤ 40 at every station, with a release-day fixture.
- The caption shows "turns N today" for a birthday fixture.
- Reduced motion: no grow-in and no shooting star.
- Share captures render without halos, sparks or the shooting star.
- The existing suites stay green.

## 8. Risks

- **Many trees within a short time of each other.** Golden spacing keeps hues apart regardless of planting dates, but two trees can still be about 12° apart, such as indices 0 and 5. That is acceptable at seven trees. Raising the lightness spread is a one-constant change.
- **Grow-in feels like a delay.** It is 4 s, any input ends it, and it plays once per session.
- **Release-heavy weeks.** The owner releases often, so the shooting star may show most days. It stays brief and infrequent (16–30 s cycles).
- **Draw calls.** §6.2's fallback keeps the peak under 40.

# orchurate: the GitHub profile

Status: draft for owner review · 2026-12-15
Builds on: `2026-12-14-orchurate-chill-walk-design.md` (shipped).

## 1. Intent

The owner wants the orchard on their GitHub profile page (`github.com/momentmaker`). Today the profile has no README: only the bio "know within, do without" and the link to fz.ax.

Constraint: a GitHub README runs no JavaScript and allows no iframes. It does show images, including animated SVGs (CSS animation inside the file plays), and `<picture>` sources keyed on `prefers-color-scheme`.

The owner approved:

- a living glyph-orchard banner
- one tile per project, with today's fruit
- a weekly line in real text
- growth rings
- easter eggs: the anomaly section, and a note in each SVG's source
- real weather and moon phase
- almost no words beyond the bio line
- the hybrid approach: the orchard's build draws everything; a tiny workflow in the profile repo pastes a generated block into its README

Success means:

- The profile shows the orchard by day in light mode and by night in dark mode.
- The profile changes with the seasons and the week's work, without anyone editing it.
- A project added to `projects.yaml` appears on the profile with no README edit.
- Every image respects `prefers-reduced-motion`.
- Every image stays within its size budget.

## 2. Scope

In scope:

- in orchurate:
  - a new pure module set `src/profile/`
  - a build script `scripts/profile.ts`
  - a deploy step
  - size budgets
  - one harvest field (`totals.years`)
- a new public repo `momentmaker/momentmaker`, containing:
  - `README.md`
  - `.github/workflows/orchard.yml`
  - `scripts/update-readme.mjs` and its tests

Out of scope:

- badges in each project's own README (declined)
- the Umami visitor count (declined)
- any change to the live orchard's look or client JavaScript; the JS budget is untouched

## 3. Shared rules for every SVG

- **Where they're built.** All SVGs are drawn in Node at build time from `dist/data/overview.json` and the per-project `dist/data/<id>.json`. They are written to `dist/profile/` and served at `https://orchurate.com/profile/`.
- **Day and night.** Every image has a `-day` and a `-night` file.
  - Both skies are the orchard's own and both are dark: day is deep navy (`0x061226` → `0x0d2240`), night is near-black. Light-mode visitors see a brighter dark panel, not a light sky.
  - Day uses `SKY.day` and phase `'day'`; night uses `SKY.night` and phase `'night'`, from `src/orchard/seasons.ts`.
  - The season is `seasonFor(buildDate)`.
- **Determinism.** Randomness comes from `seeded(key, …)` in `src/lib/prng`, keyed by the build date (`YYYY-MM-DD`, UTC) and the project id. The same data and date give byte-identical files.
- **Font.** The JetBrains Mono latin 400 woff2 from `@fontsource/jetbrains-mono` is embedded once per file as a base64 `@font-face`. Characters outside it fall back to `ui-monospace, monospace`.
- **Motion.**
  - All animation is CSS `@keyframes` inside the SVG's `<style>`.
  - A `@media (prefers-reduced-motion: reduce)` block sets `animation: none` on everything.
  - At rest, the first frame is a complete still picture.
- **The source note.** Each file starts with this comment:

  ```
  <!-- know within, do without · this orchard grows from the code of momentmaker's projects · walk it at https://orchurate.com -->
  ```
- **Escaping.** All data text (names, taglines, commit messages) is XML-escaped.
- **Validity.** Every file must parse as XML.

## 4. The images

### 4.1 Banner: `banner-day.svg`, `banner-night.svg` (1280×400)

- **Layout.**
  - A side view of the orchard, in `walkOrder`, left to right.
  - Each grown tree is drawn from `buildTree` with its real glyph positions, projected orthographically (x, y). Depth (z) maps to opacity, 0.45–1.
  - Trees keep their true relative heights. All trees are scaled together so the tallest is 70% of the banner height.
  - Horizontal spacing is proportional to each tree's `radius`.
  - Seedlings come from `buildSeedling`.
- **Glyph sampling.**
  - `BANNER_GLYPHS = 700` per tree, drawn by a seeded sample of the tree's glyph indices without replacement.
  - The real character for each glyph is taken from `glyphs.chars`.
- **Ground.** A soft ground line, with the garden path drawn as `·` glyphs along it in the trail color `0x5fd4ff` (`PATH_COLOR` in `ground.ts`, exported for this).
- **Breeze.**
  - Each tree's glyphs are grouped into three height bands, each a `<g>` with a `skewX` keyframe anchored at the tree's base.
  - The amplitude grows with band height: 0.4°, 1.0° and 1.8°.
  - One gust cycle lasts 12 s. Each tree's `animation-delay` follows its x position, so the gust travels left to right.
- **Weather.**
  - `weatherFor(season, phase)` picks the kind: petals, pollen, leaves, snow or fireflies.
  - 40 particles use `WEATHER_TEXT` glyphs and the kind's colors.
  - They fall or drift through seeded paths with seeded delays.
  - Fireflies blink in opacity instead of falling.
- **Moon (night only).**
  - Drawn from `moonPhase(buildDate)` and `moonIllumination`, as a disc with a lit shape: two arcs forming the terminator.
  - Its position is fixed at the upper right.
- **The anomaly.** If `overview.anomaly` exists and its project is drawn, the anomaly character is drawn in gold (`#f2c14e`) at one seeded glyph position of that tree, with a slow glow pulse.
- **Text.** "orchurate" at the lower left, in the site's small-caps style.
- **Budget.** ≤ 350 KB per file.

### 4.2 Project tiles: `tree-<id>-day.svg`, `tree-<id>-night.svg` (400×300)

- The tree is centered, using `TILE_GLYPHS = 900` sampled glyphs, with the same breeze (one band set) and the season's sky colors.
- The project name and tagline appear below the tree. The tagline is cut at 48 characters with "…".
- **Sap.**
  - Applies when the project has a commit within `SAP_DAYS = 14` of the build date.
  - A gradient stroke rises along the trunk segments (the chain of `buildTree` segments from the origin up to `trunkTop`) on a 4 s loop.
- **Today's fruit.**
  - The newest commit within `FRUIT_DAYS = 30`, if any, hangs as a small `●` in `PALETTE.amber` at a seeded twig position.
  - Beside it is the commit's subject (`m`), cut at 60 characters with "…".
  - No recent commit means no fruit.
- **Seedlings.** A seedling tile shows the seedling and the label "seedling". It has no fruit and no sap.
- **Budget.** ≤ 150 KB per file.

### 4.3 Growth rings: `rings-day.svg`, `rings-night.svg` (300×300)

- `totals.years` is summed across all projects: a map from UTC year to commit count.
- There is one concentric ring per year, oldest innermost. Ring thickness is `2 + 10 × count / maxCount` px.
- The current year's ring draws itself through `stroke-dashoffset` over 6 s, once.
- Caption: `<total commits> commits · <years> years`.
- **Budget.** ≤ 60 KB per file. No font glyph sampling; the caption uses the embedded font.

## 5. The generated block: `profile/block.md`

`scripts/profile.ts` also writes `dist/profile/block.md`. Its content, in order:

1. **The weekly line**, from commits whose `t` falls in the 7 days before the build date. At most three items, joined by " · ":
   - `<name> grew <n> lines`, where n = Σ(a − d) > 0. The largest growth comes first.
   - `<name> was pruned by <n> lines`, when Σ(a − d) < 0.
   - `<name> sprouted`, when `firstCommit.t` falls in the window.
   - `<k> new notes in the guestbook` (or `1 new note…`), from `overview.guestbook[].createdAt`.
   - If there are no items: `A quiet week in the orchard.`
   - Rendered as: `**This week in the orchard:** <items>`
2. **The tile grid**: an HTML `<table>` with two tiles per row, in `walkOrder`.
   - Each cell is `<a href="https://orchurate.com/p/<id>/"><picture>…</picture></a>`.
   - The `<picture>` has a `prefers-color-scheme: dark` source pointing at the night tile.
   - The `alt` is `<name>: <tagline>`.

The block contains no markers; the profile workflow adds them. Escaping: names, taglines and messages are escaped for HTML.

## 6. The profile repo: `momentmaker/momentmaker`

### 6.1 README.md (static, except between the markers)

```html
<a href="https://orchurate.com"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://orchurate.com/profile/banner-night.svg">
  <img alt="An orchard of trees grown from the code of momentmaker's projects" src="https://orchurate.com/profile/banner-day.svg">
</picture></a>

<p align="center"><em>know within, do without</em></p>

<!-- orchard:start -->
<!-- orchard:end -->

<p align="center"><picture>…rings-night / rings-day…</picture></p>

<details><summary>something odd in the orchard…</summary>
One character in the orchard is not like the others. <a href="https://orchurate.com/anomaly/">Find it.</a>
</details>

<p align="center"><a href="https://orchurate.com">walk the orchard</a> · <a href="https://orchurate.com/#guestbook">leave a note under a tree</a> · <a href="https://fz.ax">fz.ax</a></p>
```

The guestbook anchor must match the live site's guestbook id; the plan checks it.

### 6.2 `scripts/update-readme.mjs`

Plain Node with no dependencies. It runs these steps:

1. Fetch `https://orchurate.com/profile/block.md` with a 20 s timeout.
2. Validate:
   - status 200
   - size ≤ 8 KB
   - every `href` and `src` starts with `https://orchurate.com/`
   - no `<script`, `<iframe` or `on…=` attributes
3. Replace everything between `<!-- orchard:start -->` and `<!-- orchard:end -->` with the block, wrapped in blank lines.
4. Write `README.md` only if the content changed.

On any failure it exits non-zero with a message naming the check. It never writes a partial README. If the markers are missing or out of order, it fails.

Tests use `node:test`:

- the marker replacement
- an unchanged block that produces no write
- each validation rejection
- missing markers

### 6.3 `.github/workflows/orchard.yml`

- Triggers: `schedule: '17 7 * * *'` (an hour after the orchard's 06:17 deploy) and `workflow_dispatch`.
- Permissions: `contents: write` only.
- Steps:
  1. checkout
  2. `node --test`
  3. `node scripts/update-readme.mjs`
  4. If `git diff --quiet` fails, commit as `github-actions[bot]` with the message `chore: the orchard this week` and push.

### 6.4 Creating the repo

Creating the public repo and its first push are outward-facing. They happen only on the owner's go-ahead, after the orchurate side is deployed and the images are live.

## 7. Changes in orchurate

- **`harvest/history.ts`.** `parseGitLog` counts commits per UTC year over the full log, not only the capped list, into `totals.years: Record<string, number>`. `Totals` in `src/lib/types.ts` gains `years`. The harvest's empty totals gain `years: {}`.
- **`src/profile/`.** Pure modules, each unit-tested:

  | Module | Role |
  |---|---|
  | `svg.ts` | document shell, font embed, source note, escaping, reduced-motion block |
  | `sample.ts` | seeded glyph sampling |
  | `banner.ts` | §4.1 |
  | `tile.ts` | §4.2 |
  | `fruit.ts` | fruit pick |
  | `rings.ts` | §4.3 |
  | `week.ts` | weekly line |
  | `block.ts` | §5 |
- **`scripts/profile.ts`.** Reads `dist/data`, takes the build date from `overview.generatedAt`, writes `dist/profile/*`.
- **`package.json`.** Adds `"profile": "tsx scripts/profile.ts"`.
- **`deploy.yml`.** Adds a "Profile images" step (`npm run profile`) after "Capture share images" and before "Size budgets".
- **`scripts/budgets.ts`.** Adds `PROFILE_BANNER_BUDGET = 350 KB`, `PROFILE_TILE_BUDGET = 150 KB` and `PROFILE_RINGS_BUDGET = 60 KB`, checked by `check:size`.
- **Cache headers.** GitHub Pages serves `max-age=600`, which GitHub's image proxy honors. The URLs stay fixed.

## 8. Testing

**Unit tests (Vitest), in orchurate:**

- `week`:
  - growth, pruning, sprouting and note counts
  - ordering, and the cap of three items
  - the quiet week
  - the 7-day window edges
- `sample`:
  - seeded, so the same key gives the same sample
  - without replacement
  - capped at the tree's glyph count
- `fruit`:
  - picks the newest commit within 30 days
  - no fruit beyond 30 days
  - the message is cut at 60 characters
- `rings`:
  - one ring per year, oldest innermost
  - thickness bounds
  - the current-year ring is the one animated
- `svg`:
  - escaping
  - the source note comes first
  - the reduced-motion block is present
- `banner`, `tile` and `rings` output:
  - parses as XML
  - stays within budget on the real data in `public/data`
  - day and night differ in sky colors
  - night has the moon; day doesn't
  - the anomaly is drawn when present
- `block`:
  - tiles follow `walkOrder`
  - links and images only point to orchurate.com
  - the dark source is present
  - HTML is escaped
- `harvest`: `totals.years` counts every commit, including those past the cap.

**Profile repo:** `node --test`, as in §6.2.

**By eye, before the repo goes public:**

- Render a local copy of the README in GitHub's markdown preview through `gh api markdown`, and screenshot it in light and dark.
- Open each SVG in Chrome with reduced motion on and off.

## 9. Risks

- **GitHub's image proxy caches longer than `max-age`.** The fallback is to append the build stamp as a query string in `block.md`. The banner and rings URLs are in the static README, so they would then need the workflow to rewrite their stamp as well. This is added only if staleness is seen.
- **SVG animation cost on weak devices.** About 8 × 700 animated glyphs sit in 24 groups, and only the groups animate, not individual glyphs. If profiling shows jank, `BANNER_GLYPHS` is lowered.
- **Font fallback.** Characters outside latin, such as CJK and box drawing, render in the system monospace font. This is acceptable at this size.

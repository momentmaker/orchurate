# orchurate.com — Identity, Atmosphere & Extras design

Date: 2026-12-13
Status: Draft for review
Builds on: `2026-12-13-orchurate-orchard-v1-design.md` (live at orchurate.com)

## 1. Intent

The first launch shipped the code-grown orchard. This round makes the site
recognizable, shareable and discoverable, gives the scene depth, and adds the
four extras the owner picked.

**What the owner asked for**

- The background feels too plain; chose layered atmosphere "D" (stars + real
  moon, data aurora, distant forest + fog), responding to time of day and season.
- A logo (point-cloud tree mark, option D), title, description, share (OG)
  images, SEO and answer-engine (AEO) basics.
- The extras: wallpaper capture, seed guestbook, the Anomaly, soundscape.
- Guestbook as an in-page form (giscus), not a link-out.
- Finding the Anomaly unlocks a golden wallpaper, a golden guestbook seed and a
  secret lore page.
- One combined round (single spec and plan).
- Rendering approach "A": one renderer for everything — share images are CI
  screenshots of the real orchard; wallpapers render in the browser; sound is
  synthesized with Web Audio.

**Assumptions**

- Hosting stays on GitHub Pages; DNS on Cloudflare; no server.
- giscus requires the repo to be public, Discussions enabled, and the giscus
  GitHub App installed (owner action at launch).
- Every v1 rule still holds: the two-click rule, no broken links, fallbacks for
  no JS / reduced motion / no WebGL, untrusted text never rendered as HTML.

## 2. Scope

In: sections 3–9. Out (unchanged from v1 roadmap): tree interactions (pluck,
ride the sap, time-lapse, gusts, dormancy, roots), nearly-live polling,
subdomain kit, live visitor presence. The v1 deferred minor findings stay
deferred unless the work below touches the same code.

## 3. Identity, metadata, SEO and AEO

### 3.1 Logo

- **Large mark** (option D): a sphere of glowing points on a short trunk with
  one amber fruit. Used in the header next to the `orchurate` wordmark, for app
  icons and on share images.
- **Small mark** for 16 and 32 px: the same tree simplified to about 24 larger
  dots, the trunk and the fruit.
- `scripts/make-icons.ts` draws both deterministically (seed `orchurate-logo`)
  as SVG and rasterizes PNGs with Playwright. Outputs (committed, regenerated
  only when the mark changes):
  `public/logo.svg`, `public/favicon.svg` (small mark),
  `public/icon-32.png`, `public/apple-touch-icon.png` (180),
  `public/icon-192.png`, `public/icon-512.png`, `public/manifest.webmanifest`
  (name and short_name `orchurate`, `theme_color` and `background_color`
  `#03060c`).

### 3.2 Per-project pages

- Each project gets `/p/<id>/`: the same page (orchard, list, plain list) with
  that project's panel open on load, its own title, description, share image
  and canonical URL.
- Title: `<name> — <tagline> · orchurate`. Description: the tagline.
- The panel gains a **Share** button that copies `https://orchurate.com/p/<id>/`
  and shows "Link copied".
- `#<id>` links keep working on every page.

### 3.3 Metadata on every page

- `<title>`, meta description, canonical link.
- Open Graph: `og:type` `website`, `og:title`, `og:description`, `og:url`,
  `og:image` (absolute, `https://orchurate.com/og/<id>.png?v=<build stamp>`,
  1200×630), `og:image:alt`. Twitter: `summary_large_image`.
- `theme-color` `#03060c`, favicon set, `apple-touch-icon`, manifest link.
- Home title stays `orchurate — open source, grown in public`. Home
  description: "An orchard of open source projects by momentmaker. Every tree
  is grown from its project's real code; every pulse is a real commit."

### 3.4 Search

- `sitemap.xml`: home and every `/p/<id>/`, `lastmod` from the harvest date.
- `robots.txt`: allow all; `Sitemap: https://orchurate.com/sitemap.xml`.
- JSON-LD, built by pure functions:
  - Home: `WebSite` (name, url), `Person` momentmaker (`sameAs` the GitHub
    profile), and an `ItemList` of the project pages.
  - Project page: `SoftwareSourceCode` with `codeRepository`,
    `programmingLanguage`, `license` (SPDX URL) and `url` (the live site).
    Extensions and apps are additionally typed `SoftwareApplication` with
    `applicationCategory` `BrowserApplication` (extension) or `WebApplication`
    (app, site). Vault projects name their repo owner as author; ours name
    momentmaker. Seedlings (no repo) are `SoftwareApplication` only.

### 3.5 Answer engines

- `llms.txt` at the root (markdown): a one-paragraph summary of orchurate, then
  a "Projects" list and a "Seed vault" list, each line
  `- [name](https://orchurate.com/p/<id>/): tagline. Site: <url>. Code: <repo URL>`.
- A short "What is orchurate?" paragraph in the static page.
- Each project page states its facts as plain text: commits, languages,
  license, latest release.

### 3.6 Hidden pages

`/anomaly/` (lore) and `/capture/` (share-image mode) carry
`<meta name="robots" content="noindex">` and are excluded from the sitemap and
`llms.txt`.

## 4. Share images

- `/capture/?id=<id|home>` renders the orchard full-bleed at 1200×630 with no
  UI except an overlay card: the large logo mark, the project name, tagline and
  kind. The home capture is a wide shot of several trees with the wordmark and
  the home description. Time is fixed at 22:00 in the current season; the full
  atmosphere is included. When the framed tree's detail has loaded and a frame
  has rendered, the page sets `document.body.dataset.captureReady = 'true'`.
- `scripts/capture-og.ts` (CI, after `astro build`): serves `dist/`, opens each
  capture URL in Chromium (SwiftShader), waits for `captureReady`, screenshots
  to `dist/og/<id>.png` and `dist/og/home.png`, and checks each is 1200×630.
- A failed project capture is replaced by a copy of `home.png` and reported in
  the job summary. A failed **home** capture fails the build (every page
  depends on it, and it means the renderer is broken).
- Budget: each image ≤ 600 KB.

## 5. Wallpapers ("Capture scan")

- A **Capture scan** button in the orchard's bottom-left corner opens a menu:
  - This screen — window size × device pixel ratio.
  - Desktop 5K — 5120×2880.
  - Phone — 1290×2796 (portrait).
  - Plain text — `.txt`.
  - Golden (only after the Anomaly is found) — same as "This screen", in gold.
- Images render from the live scene into an offscreen target at the chosen size
  (no name tags), with a small `orchurate` mark and `<date> · <season>` in the
  bottom-right, and download as `orchurate-<date>-<size>.png`.
- Sizes are capped to the GPU's maximum render size, keeping the aspect ratio;
  the menu then says "rendered at W×H (your graphics card's limit)".
- Plain text: the visible glyphs are projected into a 160×60 grid; per cell the
  nearest glyph wins; first line `orchurate · <date> · <season>`; downloads as
  `orchurate-<date>.txt`.
- Works with reduced motion.

## 6. The Anomaly

- **Definition.** The harvest records each project's oldest non-merge commit
  (`firstCommit: { t, m }`). The Anomaly's project is the one with the smallest
  `firstCommit.t` (ties: list order); its character is the first
  non-whitespace code point of that commit's message. Projects with an empty
  first message are skipped. If none qualify, there is no Anomaly this build.
- **Placement.** The harvest picks a glyph index inside that project's overview
  sample (so it exists in both overview and detail views), seeded by
  `<projectId>:anomaly`. The client renders that glyph with the Anomaly
  character in pale gold `#fff1a8`, 1.3× size. From afar it is a dot like the
  rest.
- **Finding it.** Clicking within 10 CSS px of its projected position, with the
  camera within one tree of it, opens the Anomaly panel ("You found the
  Anomaly"), plays a chime if sound is on, and stores
  `localStorage['orchurate.anomaly'] = <ISO date>`.
- **Unlocks** (shown in the panel and persisted):
  1. Golden wallpaper option in Capture scan (palette forced to gold, stamped
     "found the Anomaly").
  2. Golden seed instructions (section 7.5).
  3. A link to `/anomaly/`.
- **Lore page** `/anomaly/`: static; explains what the character is, which
  project and commit it came from and when, and the story of orchurate. Not
  linked elsewhere; readable by anyone who guesses the URL.

## 7. Seed guestbook

### 7.1 Setup (owner, at launch)

- Enable Discussions; create category **Seeds** in Announcement format (only
  the owner starts threads; anyone comments); create and pin the thread
  **Seed guestbook**.
- Install the giscus GitHub App on `momentmaker/orchurate`.
- `src/config/guestbook.ts` exports `{ repo, repoId, category, categoryId,
  discussionNumber }`. With `discussionNumber: null` the guestbook is disabled
  (button hidden, harvest skips it).

### 7.2 Planting

- A **Plant a seed** button (orchard corner, and in the plain list) opens a
  Guestbook dialog: "Leave a short message. It becomes a seed at the edge of
  the orchard and grows over the following weeks."
- The giscus script is injected only when the dialog first opens, with:
  `data-repo`, `data-repo-id`, `data-category`, `data-category-id`,
  `data-mapping="number"`, `data-term=<discussionNumber>`,
  `data-reactions-enabled="0"`, `data-emit-metadata="0"`,
  `data-input-position="top"`,
  `data-theme="https://orchurate.com/giscus-theme.css"`, `data-lang="en"`,
  `data-loading="lazy"`.
- Below the widget, always: "Open the guestbook on GitHub" (the thread URL),
  which is also the fallback if giscus fails.

### 7.3 Sprouting

- The deploy workflow also triggers on `discussion_comment`
  (`created`, `edited`, `deleted`), so a seed appears or disappears within a
  few minutes.
- The harvest reads the thread's top-level comments via GraphQL with the
  workflow token (build job permission `discussions: read`), paginating up to
  500. Minimized comments are skipped; replies are ignored.
- Each seed: `{ author, text, createdAt, golden }`. `text` is GitHub's
  `bodyText` (formatting already stripped), cut to 140 code points.
- Text is only ever drawn as glyphs or set via `textContent`; never as HTML.

### 7.4 Where seeds grow

- A nursery bed before the first tree (x from −14 to −4, z from −4 to 6).
- Each seed is a tiny tree of its message's visible characters, glyph count
  `clamp(2 × characters, 30, 120)`. Size by age in days `d`:
  `0.25 + 0.75 × min(1, d / 28)` of a 2-unit full height.
- The newest 60 seeds are drawn. Hover or tap shows `@author: text` in a tag.
- The plain list shows the newest 20 seeds as text under a "Guestbook" heading.

### 7.5 Golden seeds

The Anomaly panel tells finders to begin their message with `✦<char>✦`
(the Anomaly character between two `✦`). The harvest marks such comments
`golden` and the seed grows in gold. This is an honor system: anyone who reads
the lore page or the source can copy the marker.

### 7.6 Failure

- Reading comments fails: no seeds, job-summary warning, build continues.
- giscus fails to load: the GitHub link remains.

## 8. Atmosphere (layered sky "D")

### 8.1 Decisions

`atmosphereFor(date): Atmosphere` (pure, re-evaluated every 60 s) returns star
alpha and tint, aurora alpha and colors, forest brightness, fog color and
density, and the moon (phase, illuminated fraction, visible, azimuth,
elevation). Seasons and sky phases reuse v1's `seasonFor` and `skyFor`.

| Value | Dawn / Dusk | Day | Night |
|---|---|---|---|
| Star alpha | 0.3 | 0.05 | 1 |
| Aurora alpha | 0.5 | 0.15 | 1 |
| Forest brightness | 0.8 | 1 | 0.6 |
| Fog color | dawn `#c98aa6`, dusk `#d99a52` | `#8fb3c9` | `#1b2a4a` |

- Winter: star alpha × 1.2 (capped at 1), star tint `#cfe8ff` (else `#e8eeff`).
- Fog density 0.25; 0.4 in autumn and winter.
- Aurora colors: spring `#7df9ff` / `#ff8fcb`; summer `#ffd27a` / `#ffe9b0`;
  autumn `#ff5ab4` / `#b388ff`; winter `#bfe6ff` / `#e8f6ff`.
- Moon: phase from a synodic month of 29.530588 days counted from the new moon
  of 2000-01-06 18:14 UTC. Visible 17:00–07:00 local; along that window
  `a = π × hoursSince17 / 14`, elevation `35° × sin(a)`, azimuth from −60°
  (east, left) to +60° (west, right). The path is a simplification; the phase
  is real.

### 8.2 Layers (back to front)

| Layer | Content | Parallax factor |
|---|---|---|
| Sky gradient | v1 gradient | — |
| Stars | 1,500 points (phone 600); 6% are twinkling glyphs `+ * · : '` | 0.02 |
| Moon | ~400 points, terminator-shaded disc | 0.02 |
| Aurora | Two ribbons of falling-glyph streaks mid-sky | 0.33 |
| Distant forest | 40 procedural point-cloud trees, ~150 points each (phone 40%), distance 90–130 | 0.66 |
| Fog | Horizon gradient band | 0.66 |

A layer with factor `f` sits in a group whose x is `camera.x × (1 − f)`, so it
moves at `f` of the camera's speed.

### 8.3 Cost and fallbacks

- Separate atmosphere budget (~11,000 points desktop, ~4,500 phone), scaled by
  the same calibrated quality density as the trees.
- Reduced motion: drawn once; no twinkle, no aurora drift.
- Captures (sections 4–5) include the atmosphere.

## 9. Soundscape

- Off by default; a speaker toggle in the orchard corner; choice stored in
  `localStorage['orchurate.sound']`; the AudioContext is created only on the
  first click; suspended while the tab is hidden; master gain 0.35.
- All synthesized with Web Audio (no files):

| Sound | Rule |
|---|---|
| Station hum | Two slightly detuned low oscillators through a low-pass filter |
| Air | Filtered noise; gain follows camera speed |
| Birdsong | Short FM chirps; per minute: dawn 12, day 4, dusk 1, night 0 |
| Night insects | Pulsed high noise at night in summer and autumn only |
| Sap notes | C-major pentatonic; degree by language of touched files (TypeScript 0, JavaScript 1, Rust 2, Python 3, Swift 4, Go 5, CSS 6, HTML 7, Kotlin 8, others: hash of extension mod 10), falling back to the project's top language; gain scales with commit size |
| Falling leaves | Very quiet noise blip per leaf, at most 6 per second |
| Tree rustle | On hover; filtered noise centered at a frequency derived from the project id |
| Anomaly | A chime when found |

- `src/sound/score.ts` (pure, unit-tested) holds the mappings;
  `src/sound/engine.ts` owns the audio graph. The orchard emits window events
  (`orchard:sap`, `orchard:leaf`, `orchard:hover`, `orchard:anomaly`); the
  sound engine only listens.
- The language map moves from `harvest/languages.ts` to `src/lib/languages.ts`
  so the client can use it.
- Reduced motion: sound still available; no sap notes (no sap).

## 10. Build, testing and launch

### 10.1 Build

- New Astro routes: `src/pages/p/[id].astro`, `src/pages/anomaly.astro`,
  `src/pages/capture.astro`, and endpoints `sitemap.xml.ts`, `robots.txt.ts`,
  `llms.txt.ts`, all from `overview.json`.
- Overview data gains: per-project `firstCommit`; `anomaly`
  (`{ char, projectId, message, date, glyphIndex } | null`); `guestbook`
  (seeds).
- Workflow: adds the `discussion_comment` trigger; build job permissions
  `contents: read`, `discussions: read`; a "Capture share images" step after
  build, before browser tests and upload.
- Budgets: JS ≤ 300 KB gzip (unchanged; giscus is third-party and lazy, not
  counted); each share image ≤ 600 KB.

### 10.2 Tests

- Unit:
  - `atmosphereFor` at every time and season boundary; moon phase ≈ 0 at the
    reference new moon and ≈ 0.5 fourteen-and-three-quarter days later.
  - JSON-LD builders; sitemap and `llms.txt` exclude `/anomaly/` and
    `/capture/`.
  - Guestbook parsing: 140-code-point cut, minimized skipped, golden marker.
  - Anomaly selection: earliest first commit, first non-whitespace code point,
    empty messages skipped, no qualifying project → `null`.
  - Seed growth by age; glyph count clamp.
  - Sound score: language → degree, bird rate per phase, leaf-tick limiter.
  - Capture size capping; ASCII grid projection.
- Browser (Playwright):
  - `/p/kept/`: title, description, `og:image`, canonical, panel open on load;
    Share copies the URL.
  - `sitemap.xml`, `robots.txt`, `llms.txt` served; JSON-LD parses.
  - Capture scan downloads a PNG and a `.txt`.
  - With `orchurate.anomaly` set: golden wallpaper option and lore link appear.
  - Guestbook: no request to giscus before the dialog opens; with giscus
    blocked, the GitHub link is visible.
  - Sound: no AudioContext before the toggle is clicked; the choice persists.
  - Share-image step: every `/og/*.png` exists at 1200×630.

### 10.3 Launch (each step after owner confirmation)

1. Owner: enable Discussions, create the Seeds category (Announcement format),
   create and pin "Seed guestbook" (no API for categories; exact steps given).
2. Owner: install the giscus GitHub App; then fetch repo and category IDs via
   GraphQL and fill `src/config/guestbook.ts`.
3. Merge, push, watch the deploy.
4. Check previews with link-preview validators (Open Graph debuggers) for the
   home page and one project page.

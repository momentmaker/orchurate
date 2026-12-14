# orchurate.com — Orchard v1 design

Date: 2026-12-13
Status: Draft for review

## 1. Intent

orchurate.com is the home for momentmaker's open source work. It shows our own
hand-picked projects, current and future, plus a few hand-picked open source
projects by others that share our vibe. It should feel wildly creative and
unlike a normal portfolio, while still making each project's real website easy
to reach.

**What the owner asked for**

- A showcase hub for our open source projects, curated by hand (not automatic).
- Two upcoming Chrome extensions, each on its own subdomain: `kept.orchurate.com`
  and `ehlo.orchurate.com`.
- A small set of curated outside projects.
- A futuristic tech orchard: point-cloud trees made of glowing characters taken
  from each project's own code (concept "Grown from its own code"), with commits
  rising up the trunks as sap (concept "Sap stream").
- Each project's real website must be easy to reach.
- Hosted on GitHub Pages (free, fits open source).

**Assumptions** (confirmed during design unless noted)

- DNS stays on Cloudflare; the registrar is Porkbun.
- Must work on phones; reduced-motion and screen-reader users get a calm list.
- All project data comes from GitHub at build time; there is no server.

## 2. Scope

This spec covers the **first launch**: sub-project 1 (data pipeline) and
sub-project 2 (the orchard and navigation). Later sub-projects are listed in
section 10 so the ideas are not lost; each gets its own spec.

## 3. Projects at launch

Defined in `projects.yaml` (section 4.1). Order below is the order on the path.

| id | Repo | Visit link | kind | zone |
|---|---|---|---|---|
| kept | momentmaker/kept | https://ypuf.com/ until kept.orchurate.com is live, then https://kept.orchurate.com | extension | grove |
| ehlo | none yet (seedling) | none until ehlo.orchurate.com is live | extension | grove |
| pancakemaker | momentmaker/pancakemaker | https://pancakemaker.com | app | grove |
| open-points | momentmaker/open-points | https://op.iexj.com/ | dataset | grove |
| meditate-cli | walktalkmeditate/meditate-cli | https://cli.pilgrimapp.org/ | cli | grove |
| talk-cli | walktalkmeditate/talk-cli | https://talk.pilgrimapp.org/ | cli | grove |
| pilgrim-landing | walktalkmeditate/pilgrim-landing | https://pilgrimapp.org/ | site | grove |
| compound-engineering-plugin | EveryInc/compound-engineering-plugin | https://github.com/EveryInc/compound-engineering-plugin | plugin | vault |

No link ever points at a site that does not exist yet: kept keeps its current
site until its subdomain is live, and ehlo shows "Coming soon" instead of a
Visit button. Switching either is a one-line change in `projects.yaml`.

Taglines start from each repo's GitHub description and are edited by hand in
`projects.yaml`.

## 4. Data pipeline (sub-project 1)

### 4.1 `projects.yaml`

One entry per project:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique, URL-safe. Used in `orchurate.com/#<id>`. |
| `name` | yes | Display name. |
| `repo` | no | `owner/name` on GitHub. Absent means the project is a seedling. |
| `url` | yes when `repo` is set | The real site behind the Visit button. A seedling may omit it, and then shows "Coming soon". |
| `tagline` | yes | One line. |
| `kind` | yes | One of `extension`, `app`, `cli`, `dataset`, `site`, `plugin`. Used for the tag and icon. |
| `zone` | yes | `grove` (ours) or `vault` (curated outside projects). |
| `links` | no | Extra labelled links, e.g. `{ label: "Add to Chrome", url: … }`. |

The file order is the order of trees on the path and in the project list.

Validation runs first in the build and **fails the build** with a clear
message on: a missing required field, a duplicate `id`, an unknown `kind` or
`zone`, or a malformed `repo` or `url`. A bad list is an owner typo to fix.
Problems with a repo or an external site degrade instead of failing (4.2).
The size budgets are enforced by the sampler's caps, so exceeding one
indicates a bug and fails the size check (section 9).

### 4.2 Harvest steps

A TypeScript script (`harvest/`) runs in GitHub Actions. For each project with
a `repo`:

1. **Clone** the default branch with full history.
2. **File tree.** List tracked files with line counts. Skip binaries and images,
   lockfiles, minified files (`*.min.*`), and generated or vendored folders
   (`node_modules`, `dist`, `build`, `vendor`, `.git`, and similar). The result
   is the skeleton for the tree shape.
3. **Character sample.** Sample characters from each file in proportion to its
   line count. Each sample records its character, file index and line number.
   - Detail total per tree: `clamp(round(120 × √lines), 1 500, 12 000)`.
   - Overview total per tree: at most 2 000, a subset of the detail sample.
   - Sampling is deterministic, seeded by repo and path.
4. **History.** Read `git log` with per-commit added and deleted line counts.
   Keep the most recent 300 commits in detail (date, first line of message,
   lines added, lines deleted, indices of files touched) plus all-time totals.
5. **Releases.** Fetch the most recent 12 releases (name, date, URL) via the
   GitHub API using the workflow's token.
6. **Facts.** License (from the GitHub API), top 3 languages (from file
   extensions weighted by lines), total commits.
7. **Write** `overview.json` (all projects) and `<id>.json` (detail per project)
   into a build folder that is never committed.

Size budgets: each `<id>.json` at most 250 KB gzip; `overview.json` at most
300 KB gzip in total.

**Failure handling.** If cloning or reading a repo fails, that project is
rendered as a seedling with its links intact, and the failure is written to the
Actions job summary. Separately, each `url` is requested once; anything other
than a 2xx/3xx response is reported in the job summary as a warning and does
not fail the build.

### 4.3 Refresh

The publish workflow runs on every push to `main`, daily on a schedule, and on
manual dispatch.

## 5. The orchard (sub-project 2)

### 5.1 Tree shape

Generated from the harvested data. The same data always yields the same tree.

- The repo root folder is the trunk; each folder is a branch whose length and
  thickness grow with the square root of the lines beneath it; files are twigs
  at branch ends.
- Angles and bends are seeded from the project id and file paths.
- Folders deeper than 4 levels fold into a single cluster at depth 4.

### 5.2 The point cloud

- Each sampled character floats in a cluster around the twig of the file it
  came from, so the canopy is made of the files.
- Characters far from the camera render as glowing dots and fade into legible
  glyphs as they come closer.
- Colours: grove cyan `#7df9ff` → white up close; vault violet; fruit, sap and
  Visit buttons amber `#ffbf47`; background near-black deep blue.

### 5.3 Fruit, seedlings

- **Fruit:** one amber glowing fruit per harvested release (up to 12) in the
  outer canopy; the newest is the brightest.
- **Seedling:** a small pulsing sprout built from the characters of the
  project's name, tagged `GERMINATING`.

### 5.4 Sap and falling leaves (history replay)

Each tree in view replays one of its 300 recent commits every 4–8 seconds,
staggered across trees:

1. The commit message rises up the trunk in amber, then travels along the
   branches to the files the commit touched.
2. Characters at those files flare in proportion to lines added.
3. For lines deleted, characters detach, drift to the ground and fade.
4. The pulse's thickness scales with the commit's total size.

### 5.5 Seasons and sky

- Season by date (northern hemisphere): spring Mar 20 – Jun 20 (cyan, pink `*`
  blossoms), summer Jun 21 – Sep 21 (warm gold tint), autumn Sep 22 – Dec 20
  (magenta tint, characters drifting off branches), winter Dec 21 – Mar 19
  (ice blue, sparse frost dots). Seasons tint the palette; they never replace
  it.
- Sky by the visitor's local time: dawn 05:00–08:00, day 08:00–17:00, dusk
  17:00–20:00, night 20:00–05:00.

### 5.6 Camera and layout

- Trees stand along a gentle path in `projects.yaml` order. The vault tree
  stands at the far end, past a low fence of dim dots.
- Desktop: scroll, drag or arrow keys move along the path. Phones: scrolling
  down walks forward.
- Idle: slow drift. Hover: the tree comes into focus. Click: the camera flies
  to the tree and the project panel opens.

## 6. Page and navigation

The two-click rule: any project's real site is at most two clicks from page
load, whether or not the visitor touches the 3D scene.

Static HTML (works before the 3D loads and with JavaScript off):

- **Header:** wordmark, one line about the site, "Skip the orchard" link.
- **Project list**, always visible: a collapsible side panel on desktop, a
  bottom drawer on phones. Each entry: name, kind tag, **Visit ↗** (amber),
  GitHub link. Hovering an entry highlights its tree and vice versa.
- **Name tags** over trees: real `<a>` links (name + ↗ to `url`) that track
  their tree on screen.
- **Project panel** (a dialog): name, tagline, kind, total commits, latest
  release, top languages, license, then **Visit site** first, GitHub second,
  extra `links` after. Opening it sets the address to `#<id>`; loading a page
  with `#<id>` opens that panel. Esc closes it. Vault projects show
  "by <owner>" and their license.
- **Footer:** credits, MIT license, link to this repo, a short "how this
  works" note.

All links are ordinary anchors, so middle-click, ⌘-click and open-in-new-tab
work and search engines can follow them.

Fallbacks:

| Condition | What the visitor gets |
|---|---|
| "Skip the orchard", or no JavaScript | The plain list with all links |
| `prefers-reduced-motion` | The orchard, frozen: no drift, sap or falling characters |
| No WebGL, or the WebGL context is lost | The plain list |
| Screen reader | Canvas is `aria-hidden`; list and dialog are semantic and focus-managed |

Keyboard: Tab through list entries and name tags; arrow keys walk the path;
keys 1–9 jump to the first nine trees in list order; Enter opens a panel; Esc
closes it.

## 7. Performance and visual system

- **Load order:** HTML, CSS and the project list first (target: usable in under
  1 s on 4G). Then Three.js and the orchard code in the background, at most
  300 KB gzip (target 250 KB). Then `overview.json`. Each `<id>.json` loads
  when the camera approaches that tree or its panel opens.
- **Frame rate:** target 60 fps desktop, at least 30 fps on phones. Glyph
  budget on screen: 60 000 desktop, 20 000 phone. During the first 3 seconds
  the orchard measures its frame rate and lowers density until it holds the
  target.
- **Battery:** rendering pauses when the tab is hidden or the orchard is
  scrolled out of view.
- **Font:** JetBrains Mono (SIL OFL) for both glyphs and page text. The
  character set is computed at build time from the harvest (code, commit
  messages and names) and shipped in `overview.json`; the browser draws the
  glyph atlas from it once at startup, which avoids native image tooling in the
  build. Characters outside the font render as `·`.

## 8. Build, hosting and launch

### 8.1 Repo layout

```
projects.yaml
harvest/            # pipeline (section 4)
src/pages/          # Astro page: header, list, panel, fallback, footer
src/orchard/        # Three.js orchard
  tree-builder      # data → positions (pure, deterministic)
  glyph-atlas
  sap               # sap and falling-leaves animation
  seasons           # season and sky selection (pure)
  camera
  quality           # frame-rate measurement and density control
public/fonts/
```

Stack: Astro (static output) with the orchard as a client-side Three.js layer.

### 8.2 Publishing

One GitHub Actions workflow: validate `projects.yaml` → harvest → Astro build →
size check → deploy to GitHub Pages. Triggers as in 4.3. The custom domain is
set in the repo's Pages settings (no `CNAME` file is needed when deploying with
Actions).

### 8.3 Launch steps for orchurate.com

orchurate.com currently serves the old Vercel site through Cloudflare.

1. Set `orchurate.com` as the custom domain in Pages settings; verify the
   domain in the GitHub account settings.
2. In Cloudflare DNS, replace the records pointing at Vercel with GitHub
   Pages' apex records, **DNS only** (not proxied) so GitHub can issue the
   certificate; add `www` as a CNAME to `momentmaker.github.io`. Never add a
   wildcard record.
3. Turn on Enforce HTTPS once the certificate is issued.
4. After the new site is confirmed live, delete the old Vercel project.

DNS changes are made only after explicit confirmation from the owner.

## 9. Testing

- **Unit (Vitest):**
  - `projects.yaml` validation: each failure case in 4.1 fails with a clear
    message.
  - File filtering: binaries, lockfiles, minified files and vendored folders
    are skipped.
  - Tree folding at depth 4.
  - Sample sizing: the clamp formula, the overview subset, and determinism.
  - Commit history parsing: added and deleted counts, files touched, the
    300-commit cap.
  - A failed repo becomes a seedling, and the failure is reported.
  - The tree builder yields identical positions for identical input.
  - Season and sky selection at each boundary date and time.
- **Browser (Playwright)** on the built site:
  - With JavaScript off, every project name and every Visit and GitHub link is
    present.
  - `/#kept` opens the kept panel, and Esc closes it.
  - Reduced motion yields a frozen orchard; no WebGL yields the plain list.
  - Keyboard navigation (Tab, 1–9, Enter, Esc) works.
- **Size check:** the build fails if the orchard JavaScript exceeds 300 KB
  gzip or a data file exceeds its budget.

## 10. Later sub-projects (separate specs)

3. **Tree interactions:** pluck a character (expand to its line of code, link
   to it on GitHub), ride the sap, time-lapse (hold Space to replay a tree's
   whole life), gusts, dormancy frost, dependency roots linking trees
   underground, the graft seam on extensions.
4. **Nearly live:** the browser polls GitHub's public events for listed repos
   every few minutes and plays new pushes as live sap; planting animation when
   a project is added.
5. **Extras:** seed guestbook via GitHub Discussions (messages grow into small
   trees of their own characters), the Anomaly (one golden character, the first
   character of the first commit), capture scan (5K wallpaper and plain-text
   ASCII export), soundscape (each sap pulse a note, pitched by file type),
   per-project share cards that redraw on every push, live README trees,
   ambient fireflies.
6. **Subdomain kit:** shared look and entrance animation for
   `kept.orchurate.com` and `ehlo.orchurate.com` (glyph stream out of the main
   site, glyph assembly on arrival), each published as its own Pages site with
   its own custom subdomain.

Not planned: live visitor presence (needs a real-time server).

# orchurate

The home of momentmaker's open source work: an orchard where every tree is grown
from its project's own code. Live at [orchurate.com](https://orchurate.com).

- The page is one walk through a spiral orchard: trees stand in the order they
  were planted, and the path winds in to a clearing at the center where Watch
  it grow replays the whole orchard from bare ground. Grove trees run oldest on
  the outside; the seed vault sits outermost and seedlings innermost.
- Each tree's shape is its repository's folders and files; every glowing
  character is sampled from its real source. Amber pulses rising up the trunks
  are real commits; recently tended trees pulse twice as often.
- The nearest tree shows a caption with its real site, its code and when it was
  last tended; the URL follows the walk (`/#<id>`, or `/p/<id>/` for a project's
  own page), so any moment is shareable.
- The sky follows the visitor's clock and season: stars, tonight's moon, an
  aurora, a forest on the horizon, fog and seasonal weather.
- Stroll walks the orchard by itself, slowly to each tree, lingering about six
  seconds before walking on. With sound on, every tree hums a voice
  generated from its repository, all in one key; at a tree only its own voice
  sounds.
- A gentle breeze moves through the trees, footsteps bob as you walk, the
  garden path glows a few steps ahead, warm motes drift at dawn and dusk, and
  after a minute of stillness the view drifts up into the canopy. None of this
  happens with reduced motion on, apart from the path glow.
- Capture saves wallpapers, a hidden golden Anomaly unlocks extras, and a
  GitHub Discussions guestbook grows visitors' messages into seeds.
- Without JavaScript or WebGL the page is a plain list with every link. A
  sitemap and `llms.txt` list every project for crawlers and agents.
- Analytics are [Umami](https://umami.is) at analytics.jivx.com: page views
  only, hash changes ignored so walking between trees is not counted, and
  nothing is sent from any host but orchurate.com. The capture page is untracked.

## Add or change a project

Edit [`projects.yaml`](projects.yaml) and push. Fields:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique, lowercase; used in `orchurate.com/#<id>` |
| `name` | yes | Display name |
| `repo` | no | `owner/name` on GitHub; leave out for a seedling |
| `url` | with `repo` | The real site behind the Visit button |
| `tagline` | yes | One line |
| `kind` | yes | `extension`, `app`, `cli`, `dataset`, `site` or `plugin` |
| `zone` | yes | `grove` (ours) or `vault` (outside projects we love) |
| `links` | no | Extra `{ label, url }` links, e.g. Add to Chrome |

The site rebuilds on every push, daily, and on demand from the Actions tab.

## Develop

```sh
npm install
npm run harvest      # clones the listed repos into public/data (set GITHUB_TOKEN=$(gh auth token) to avoid rate limits)
npm run dev          # http://localhost:4321
npm test             # unit tests
npm run build && npm run test:e2e
npm run check:size
npm run icons        # regenerate the logo, favicons and manifest (only when the mark changes)
npm run capture:og   # after a build: capture share images into dist/og/
```

## Guestbook

Seeds come from the pinned "Seed guestbook" discussion. Hide or delete a
comment on GitHub and its seed disappears after the next build (comments
trigger a rebuild). Configuration lives in `src/config/guestbook.ts`.

## License

[MIT](LICENSE)

# orchurate

The home of momentmaker's open source work: an orchard where every tree is grown
from its project's own code. Live at [orchurate.com](https://orchurate.com).

- Each tree's shape is its repository's folders and files; every glowing
  character is sampled from its real source.
- Amber pulses rising up the trunks are real commits; deleted lines fall as leaves.
- Every project's real site is one click away in the side list, and the page works
  without JavaScript.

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
```

## License

[MIT](LICENSE)

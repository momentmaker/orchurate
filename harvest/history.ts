import { DETAIL_COMMITS, type CommitRecord, type FirstCommit, type Totals } from '../src/lib/types';

export const MESSAGE_MAX = 120;

export const GIT_LOG_ARGS = ['log', '--no-merges', '--no-renames', '--numstat', '--format=%x1e%ct%x1f%s', 'HEAD'];

function count(value: string): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : 0;
}

export function parseGitLog(
  output: string,
  pathIndex: Map<string, number>,
  cap: number = DETAIL_COMMITS,
): { commits: CommitRecord[]; totals: Totals; first: FirstCommit | null; births: number[] } {
  const commits: CommitRecord[] = [];
  const totals: Totals = { commits: 0, added: 0, deleted: 0, years: {} };
  let first: FirstCommit | null = null;
  const births = Array<number>(pathIndex.size).fill(0);

  for (const chunk of output.split('\x1e')) {
    if (chunk.trim() === '') continue;
    const [header, ...rest] = chunk.split('\n');
    const sep = header.indexOf('\x1f');
    const t = count(header.slice(0, sep));
    const m = Array.from(header.slice(sep + 1)).slice(0, MESSAGE_MAX).join('');
    first = { t, m };
    let a = 0;
    let d = 0;
    const f = new Set<number>();
    for (const line of rest) {
      const parts = line.split('\t');
      if (parts.length < 3) continue;
      a += count(parts[0]);
      d += count(parts[1]);
      const index = pathIndex.get(parts.slice(2).join('\t'));
      if (index !== undefined) {
        f.add(index);
        births[index] = t;
      }
    }
    totals.commits += 1;
    totals.added += a;
    totals.deleted += d;
    const year = String(new Date(t * 1000).getUTCFullYear());
    totals.years[year] = (totals.years[year] ?? 0) + 1;
    if (commits.length < cap) commits.push({ t, m, a, d, f: [...f].sort((x, y) => x - y) });
  }
  return { commits, totals, first, births };
}

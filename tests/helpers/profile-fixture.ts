import type { CommitRecord, FirstCommit, Overview, OverviewProject, ProjectDetail, Seed, TreeNode, Zone } from '../../src/lib/types';
import type { ProfileInput } from '../../src/profile/input';

export const FONT = 'AAAA';
const CODE = 'export const grow = (tree) => tree.map((x) => x + 1); // <&> "ok"';

export interface FixtureOptions {
  status?: 'grown' | 'seedling';
  zone?: Zone;
  glyphs?: number;
  files?: number;
  lines?: number;
  commits?: CommitRecord[];
  firstCommit?: FirstCommit | null;
  years?: Record<string, number>;
  name?: string;
  tagline?: string;
}

function fixtureTree(files: number, lines: number): TreeNode {
  const per = Math.max(1, Math.ceil(files / 4));
  const children: TreeNode[] = [];
  for (let d = 0; d < 4; d++) {
    const indices = Array.from({ length: per }, (_, k) => d * per + k).filter((i) => i < files);
    if (indices.length === 0) continue;
    children.push({
      name: `dir${d}`,
      lines: Math.round(lines / 4),
      children: indices.map((i) => ({ name: `f${i}.ts`, lines: Math.max(1, Math.round(lines / files)), files: [i] })),
    });
  }
  return { name: 'root', lines, children };
}

export function fixtureProject(id: string, o: FixtureOptions = {}): OverviewProject {
  const status = o.status ?? 'grown';
  const files = o.files ?? 40;
  const lines = o.lines ?? 40_000;
  const count = status === 'grown' ? (o.glyphs ?? 2000) : 0;
  const chars = Array.from({ length: count }, (_, i) => CODE[i % CODE.length]);
  return {
    entry: { id, name: o.name ?? id, tagline: o.tagline ?? `${id} grows here`, kind: 'app', zone: o.zone ?? 'grove', links: [] },
    status,
    tree: status === 'grown' ? fixtureTree(files, lines) : null,
    glyphs: { chars, file: chars.map((_, i) => i % files), line: chars.map(() => 1) },
    commits: o.commits ?? [],
    totals: { commits: 0, added: 0, deleted: 0, years: o.years ?? {} },
    releases: [],
    license: null,
    languages: [],
    firstCommit: o.firstCommit === undefined ? { t: 1_700_000_000, m: 'init' } : o.firstCommit,
    hasDetail: false,
  };
}

export function fixtureOverview(projects: OverviewProject[], extras: Partial<Overview> = {}): Overview {
  return { generatedAt: '2026-07-15T06:17:00.000Z', charset: [], projects, anomaly: null, guestbook: [], ...extras };
}

export function fixtureSeed(createdAt: string): Seed {
  return { author: 'someone', text: 'hello', createdAt, golden: false };
}

export function fixtureInput(overview: Overview, o: { date?: string; details?: ProjectDetail[] } = {}): ProfileInput {
  return {
    overview,
    details: new Map((o.details ?? []).map((d) => [d.id, d])),
    date: new Date(o.date ?? overview.generatedAt),
    fontBase64: FONT,
  };
}

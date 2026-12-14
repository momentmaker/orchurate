import { seeded } from '../src/lib/prng';
import type { Anomaly, OverviewProject } from '../src/lib/types';

export function firstVisibleChar(message: string): string | null {
  for (const c of Array.from(message)) if (!/\s/.test(c)) return c;
  return null;
}

export function findAnomaly(projects: OverviewProject[]): Anomaly | null {
  let best: { project: OverviewProject; char: string; t: number; m: string } | null = null;
  for (const project of projects) {
    if (!project.firstCommit || project.glyphs.chars.length === 0) continue;
    const char = firstVisibleChar(project.firstCommit.m);
    if (!char) continue;
    if (!best || project.firstCommit.t < best.t) best = { project, char, ...project.firstCommit };
  }
  if (!best) return null;
  const count = best.project.glyphs.chars.length;
  return {
    char: best.char,
    projectId: best.project.entry.id,
    message: best.m,
    date: new Date(best.t * 1000).toISOString(),
    glyphIndex: Math.floor(seeded(best.project.entry.id, 'anomaly')() * count),
  };
}

import type { CommitRecord, OverviewProject } from '../lib/types';

export const GROW_SECONDS = 15;
export const GROW_STILLS = 5;
export const NOT_GROWING = 1e9;
const DAY = 86_400;

export interface GrowWindow {
  start: number;
  end: number;
}

export function toDays(t: number): number {
  return t / DAY;
}

export function fileBirths(fileCount: number, planted: number, births: number[] | undefined, commits: CommitRecord[]): number[] {
  const oldest = Array<number>(fileCount).fill(Number.POSITIVE_INFINITY);
  for (const c of commits) for (const f of c.f) if (f >= 0 && f < fileCount && c.t < oldest[f]) oldest[f] = c.t;
  return oldest.map((fromCommits, i) => {
    const harvested = births?.[i] ?? 0;
    const known = harvested > 0 ? harvested : Number.isFinite(fromCommits) ? fromCommits : planted;
    return Math.max(known, planted);
  });
}

export function glyphBirthDays(glyphFiles: ArrayLike<number>, fileBirth: number[], planted: number): Float32Array {
  return Float32Array.from({ length: glyphFiles.length }, (_, i) => {
    const f = glyphFiles[i];
    return toDays(f >= 0 && f < fileBirth.length ? fileBirth[f] : planted);
  });
}

export function segmentBirthDays(segmentFiles: number[][], fileBirth: number[], planted: number): Float32Array {
  const days = new Float32Array(segmentFiles.length * 2);
  segmentFiles.forEach((files, s) => {
    let oldest = Number.POSITIVE_INFINITY;
    for (const f of files) if (f >= 0 && f < fileBirth.length && fileBirth[f] < oldest) oldest = fileBirth[f];
    const d = toDays(Number.isFinite(oldest) ? oldest : planted);
    days[s * 2] = d;
    days[s * 2 + 1] = d;
  });
  return days;
}

export function growWindow(projects: OverviewProject[], now: Date): GrowWindow {
  const end = now.getTime() / 1000;
  const planted = projects.filter((p) => p.entry.zone === 'grove' && p.firstCommit !== null).map((p) => p.firstCommit!.t);
  return { start: planted.length ? Math.min(...planted) : end - 30 * DAY, end };
}

export function plantedAt(p: OverviewProject, window: GrowWindow): number {
  return p.firstCommit?.t ?? window.end;
}

export function growClock(elapsedSec: number, window: GrowWindow, seconds = GROW_SECONDS): number {
  const f = Math.min(1, Math.max(0, elapsedSec / seconds));
  return window.start + f * (window.end - window.start);
}

export function growStills(window: GrowWindow, count = GROW_STILLS): number[] {
  return Array.from({ length: count }, (_, k) => window.start + ((k + 1) / count) * (window.end - window.start));
}

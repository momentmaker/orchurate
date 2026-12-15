import type { CommitRecord } from '../lib/types';
import { cut } from './svg';

export const FRUIT_DAYS = 30;
export const SAP_DAYS = 14;
export const FRUIT_MESSAGE_MAX = 60;
const DAY_SECONDS = 86_400;

export function newestWithin(commits: CommitRecord[], date: Date, days: number): CommitRecord | null {
  const now = date.getTime() / 1000;
  const from = now - days * DAY_SECONDS;
  let best: CommitRecord | null = null;
  for (const c of commits) {
    if (c.t > from && c.t <= now && (best === null || c.t > best.t)) best = c;
  }
  return best;
}

export function fruitFor(commits: CommitRecord[], date: Date): { message: string; t: number } | null {
  const c = newestWithin(commits, date, FRUIT_DAYS);
  return c ? { message: cut(c.m, FRUIT_MESSAGE_MAX), t: c.t } : null;
}

export function hasSap(commits: CommitRecord[], date: Date): boolean {
  return newestWithin(commits, date, SAP_DAYS) !== null;
}

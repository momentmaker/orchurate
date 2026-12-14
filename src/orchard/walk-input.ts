import type { Walk } from './walk';

export const PENDING_STALL_MS = 900;
const PENDING_SLACK = 0.01;

export type WalkStep = 1 | -1 | 'first' | 'last';

export interface PendingTarget {
  station: number;
  gap: number;
  movedAt: number;
}

export function walkStep(key: string): WalkStep | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
  if (key === 'Home') return 'first';
  return key === 'End' ? 'last' : null;
}

export function nextTarget(pending: PendingTarget | null, current: number, step: WalkStep, now: number, walk: Walk): number {
  const last = walk.stationCount - 1;
  if (step === 'first') return 0;
  if (step === 'last') return last;
  const live = pending !== null && (pending.gap < PENDING_SLACK || now - pending.movedAt < PENDING_STALL_MS);
  const from = live ? pending.station : current;
  return Math.min(last, Math.max(0, from + step));
}

export function followPending(pending: PendingTarget, scrollT: number, now: number): PendingTarget | null {
  const gap = Math.abs(scrollT - pending.station);
  if (gap > pending.gap + PENDING_SLACK) return null;
  return gap < pending.gap ? { station: pending.station, gap, movedAt: now } : pending;
}

export function wheelMovesWalk(e: { deltaY: number; ctrlKey: boolean }, scrollT: number, walk: Walk): boolean {
  if (e.ctrlKey) return false;
  if (e.deltaY < 0) return scrollT > 0;
  return e.deltaY > 0 && scrollT < walk.stationCount - 1;
}

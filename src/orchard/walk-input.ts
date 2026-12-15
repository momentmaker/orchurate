import type { Walk } from './walk';

export type WalkStep = 1 | -1 | 'first' | 'last';

export function walkStep(key: string): WalkStep | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') return 1;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return -1;
  if (key === 'Home') return 'first';
  return key === 'End' ? 'last' : null;
}

export function stepFrom(from: number, step: WalkStep, walk: Walk): number {
  const last = walk.stationCount - 1;
  if (step === 'first') return 0;
  if (step === 'last') return last;
  return Math.min(last, Math.max(0, from + step));
}

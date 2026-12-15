import type { SkyPhase } from './seasons';

export const SPARKS_PHONE = 30;
export const SPARKS_LAPTOP = 80;
export const BIRTHDAY_MOTES = 12;
export const HALO_RATE = (2 * Math.PI) / 7;
export const HALO_BREATH = 0.25;
export const HALO_HEIGHT = 0.62;
export const HALO_SPAN = 2.5;
export const HALO_CUTOFF = 0.003;
const HALO_ALPHA: Record<SkyPhase, number> = { night: 0.32, dusk: 0.23, dawn: 0.23, day: 0.14 };

export function allocateSparks(counts: number[], cap: number): number[] {
  let left = cap;
  return counts.map((n) => {
    const take = Math.max(0, Math.min(n, left));
    left -= take;
    return take;
  });
}

export function haloAlpha(phase: SkyPhase): number {
  return HALO_ALPHA[phase];
}

const POINT_LIMIT_SHARE = 0.9;
const FALLBACK_POINT_SIZE = 256;

export function haloPointLimit(range: ArrayLike<number> | null): number {
  const max = range?.[1] ?? 0;
  return Math.round((max > 0 ? max : FALLBACK_POINT_SIZE) * POINT_LIMIT_SHARE);
}

export function haloFit(wanted: number, limit: number): number {
  return Math.min(1, Math.max(0, 2 - wanted / limit));
}

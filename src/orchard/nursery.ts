import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';
import { CLEARING_RADIUS } from './spiral';

export const NURSERY_MAX = 60;
export const SEED_FULL_HEIGHT = 2;
export const SEED_TAG_RADIUS_PX = 14;
const DAY_MS = 86_400_000;
const GROW_DAYS = 28;
export const NURSERY_INNER = 2.5;
const GOLDEN_ANGLE = 2.399963;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function seedScale(createdAt: string, now: Date): number {
  const born = Date.parse(createdAt);
  if (!Number.isFinite(born)) return 1;
  const days = Math.max(0, (now.getTime() - born) / DAY_MS);
  return 0.25 + 0.75 * Math.min(1, days / GROW_DAYS);
}

export function seedGlyphCount(text: string): number {
  const visible = Array.from(text).filter((c) => !/\s/.test(c)).length;
  return clamp(visible * 2, 30, 120);
}

export function visibleSeeds(seeds: Seed[]): Seed[] {
  return seeds.slice(0, NURSERY_MAX);
}

export function nurseryPositions(count: number): { x: number; z: number }[] {
  const rng = seeded('nursery');
  const outer = CLEARING_RADIUS * 0.7;
  return Array.from({ length: count }, (_, i) => {
    const r = NURSERY_INNER + (outer - NURSERY_INNER) * Math.sqrt((i + 0.5) / Math.max(1, count));
    const angle = i * GOLDEN_ANGLE + (rng() - 0.5) * 0.2;
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
  });
}

export function nearestSeed(
  pointer: { x: number; y: number },
  projected: Array<{ x: number; y: number; visible: boolean }>,
  radius = SEED_TAG_RADIUS_PX,
): number | null {
  let best: number | null = null;
  let bestDistance = radius;
  projected.forEach((p, i) => {
    if (!p.visible) return;
    const d = Math.hypot(pointer.x - p.x, pointer.y - p.y);
    if (d <= bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

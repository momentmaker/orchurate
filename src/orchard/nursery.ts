import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';

export const NURSERY_MAX = 60;
export const SEED_FULL_HEIGHT = 2;
export const SEED_TAG_RADIUS_PX = 14;
const DAY_MS = 86_400_000;
const GROW_DAYS = 28;
const BED = { minX: -14, maxX: -4, minZ: -4, maxZ: 6 };
const COLS = 10;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function seedScale(createdAt: string, now: Date): number {
  const days = Math.max(0, (now.getTime() - Date.parse(createdAt)) / DAY_MS);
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
  return Array.from({ length: count }, (_, i) => ({
    x: clamp(BED.minX + 0.5 + (i % COLS) * 1.0 + (rng() - 0.5) * 0.6, BED.minX, BED.maxX),
    z: clamp(BED.minZ + 0.5 + Math.floor(i / COLS) * 1.6 + (rng() - 0.5) * 0.6, BED.minZ, BED.maxZ),
  }));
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

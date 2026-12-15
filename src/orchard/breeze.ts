import { seeded } from '../lib/prng';

export const BREEZE_AMPLITUDE = 0.35;
export const BREEZE_IDLE = 0.05;
export const BREEZE_REF_HEIGHT = 14;
export const GUST_SPEED = 6;
export const GUST_WIDTH = 10;
export const GUST_SPAN = 48;
export const GUST_GAP_MIN = 8;
export const GUST_GAP_MAX = 15;
const GUST_DURATION = GUST_SPAN / GUST_SPEED;

export interface Gust {
  id: number;
  dirX: number;
  dirZ: number;
  originX: number;
  originZ: number;
  front: number;
  strength: number;
}

export interface Breeze {
  update(nowSec: number, cameraX: number, cameraZ: number): Gust;
}

export function createBreeze(rng: () => number = seeded('breeze')): Breeze {
  let id = 0;
  let start = GUST_GAP_MIN + rng() * (GUST_GAP_MAX - GUST_GAP_MIN);
  let gust: Gust = { id, dirX: 1, dirZ: 0, originX: 0, originZ: 0, front: -GUST_SPAN / 2, strength: 0 };
  let begun = false;

  return {
    update(nowSec: number, cameraX: number, cameraZ: number): Gust {
      while (nowSec >= start + GUST_DURATION) {
        start += GUST_GAP_MIN + rng() * (GUST_GAP_MAX - GUST_GAP_MIN);
        begun = false;
      }
      if (nowSec < start) return { ...gust, strength: 0 };
      if (!begun) {
        begun = true;
        id += 1;
        const angle = 0.9 + 0.5 * Math.sin(nowSec / 90) + (rng() - 0.5) * 0.7;
        gust = { id, dirX: Math.cos(angle), dirZ: Math.sin(angle), originX: cameraX, originZ: cameraZ, front: -GUST_SPAN / 2, strength: 0 };
      }
      const progress = (nowSec - start) / GUST_DURATION;
      gust = { ...gust, front: -GUST_SPAN / 2 + GUST_SPAN * progress, strength: Math.sin(Math.PI * progress) };
      return gust;
    },
  };
}

const alongOf = (g: Gust, x: number, z: number): number => (x - g.originX) * g.dirX + (z - g.originZ) * g.dirZ;

export function gustAt(g: Gust, x: number, z: number): number {
  const d = (alongOf(g, x, z) - g.front) / GUST_WIDTH;
  return g.strength * Math.exp(-d * d);
}

export function crossed(g: Gust, previousFront: number, x: number, z: number): boolean {
  if (g.strength <= 0) return false;
  const along = alongOf(g, x, z);
  return Math.max(previousFront, -GUST_SPAN / 2) < along && along <= g.front;
}

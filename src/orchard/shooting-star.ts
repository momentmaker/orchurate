import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { atmosphereFor } from './atmosphere';
import { createDiscMaterial } from './materials';
import type { OrchardHandle } from './scene';
import { releasedWithin } from './tree-traits';

export const STAR_FLIGHT = 1.1;
export const STAR_GAP_MIN = 20;
export const STAR_GAP_MAX = 30;
export const STREAK_POINTS = 12;
const STAR_RADIUS = 150;
const STREAK_LENGTH = 9;
const STAR_COLOR = 0xfff8dc;
const RECHECK_MS = 60_000;

type V3 = [number, number, number];

export interface StarFlight {
  from: V3;
  to: V3;
}

export function nextGap(rng: () => number): number {
  return STAR_GAP_MIN + rng() * (STAR_GAP_MAX - STAR_GAP_MIN);
}

export function starFlight(rng: () => number): StarFlight {
  const azimuth = rng() * Math.PI * 2;
  const sweep = 0.35 + rng() * 0.25;
  const at = (a: number, elevation: number): V3 => [Math.sin(a) * STAR_RADIUS, STAR_RADIUS * Math.sin(elevation) * 0.6 + 8, -Math.cos(a) * STAR_RADIUS];
  return { from: at(azimuth, 0.55 + rng() * 0.35), to: at(azimuth + sweep, 0.25 + rng() * 0.15) };
}

export function streakAt(flight: StarFlight, progress: number): Float32Array {
  const out = new Float32Array(STREAK_POINTS * 3);
  const dir = flight.to.map((v, k) => v - flight.from[k]);
  const length = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  for (let i = 0; i < STREAK_POINTS; i++) {
    const back = Math.max(0, progress * length - (i / (STREAK_POINTS - 1)) * STREAK_LENGTH) / length;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = flight.from[k] + dir[k] * back;
  }
  return out;
}

export function createShootingStar(handle: OrchardHandle, now: () => Date): void {
  if (handle.reducedMotion) return;
  const rng = seeded('shooting-star', now().toISOString().slice(0, 10));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAK_POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(Array.from({ length: STREAK_POINTS }, (_, i) => 1.6 * (1 - i / STREAK_POINTS)), 1));
  const material = createDiscMaterial({ color: STAR_COLOR, size: 1.4, uScale: handle.ctx.uScale, uSky: handle.ctx.uSky });
  const star = new THREE.Points(geometry, material);
  star.frustumCulled = false;
  star.visible = false;
  handle.scene.add(star);

  let enabled = false;
  const check = (): void => {
    enabled = releasedWithin(handle.overview.projects, now());
    material.uniforms.uAlpha.value = atmosphereFor(now()).starAlpha;
  };
  check();
  window.setInterval(check, RECHECK_MS);

  let nextAt = -1;
  let flight = starFlight(rng);
  let started = 0;
  handle.onFrame((nowSec) => {
    if (nextAt < 0) nextAt = nowSec + nextGap(rng);
    star.position.set(handle.camera.position.x, 0, handle.camera.position.z);
    if (!star.visible) {
      if (!enabled || nowSec < nextAt) return;
      flight = starFlight(rng);
      started = nowSec;
      star.visible = true;
    }
    const progress = (nowSec - started) / STAR_FLIGHT;
    if (progress >= 1) {
      star.visible = false;
      nextAt = nowSec + nextGap(rng);
      return;
    }
    (geometry.attributes.position as THREE.BufferAttribute).copyArray(streakAt(flight, progress)).needsUpdate = true;
  });
}

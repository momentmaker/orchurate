import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';
import type { V3 } from './camera';
import { toDays } from './growth';
import { createGlyphMaterial } from './materials';
import { nurseryPositions, SEED_FULL_HEIGHT, seedGlyphCount, seedScale, visibleSeeds } from './nursery';
import { PALETTE } from './seasons';
import type { ViewContext } from './tree-view';

export interface NurseryView {
  seeds: Seed[];
  centers: V3[];
  setDensity(fraction: number): void;
}

function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

export interface Bucket {
  positions: number[];
  glyphs: number[];
}

export function bucketPoints(bucket: Bucket, material: THREE.ShaderMaterial, shuffleKey: string, birthDay: number): THREE.Points {
  const n = bucket.glyphs.length;
  const order = Array.from({ length: n }, (_, i) => i);
  const rng = seeded(shuffleKey);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const positions = new Float32Array(n * 3);
  const glyphs = new Float32Array(n);
  order.forEach((from, to) => {
    positions.set(bucket.positions.slice(from * 3, from * 3 + 3), to * 3);
    glyphs[to] = bucket.glyphs[from];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyphs, 1));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(n), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  geometry.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n).fill(birthDay), 1));
  return new THREE.Points(geometry, material);
}

export function createNursery(scene: THREE.Scene, ctx: ViewContext, allSeeds: Seed[], now: Date): NurseryView {
  const seeds = visibleSeeds(allSeeds);
  const spots = nurseryPositions(seeds.length);
  const centers: V3[] = [];
  const grove: Bucket = { positions: [], glyphs: [] };
  const gold: Bucket = { positions: [], glyphs: [] };
  seeds.forEach((seed, i) => {
    const rng = seeded(seed.author, seed.createdAt);
    const letters = Array.from(seed.text).filter((c) => !/\s/.test(c));
    const source = letters.length ? letters : ['·'];
    const count = seedGlyphCount(seed.text);
    const height = SEED_FULL_HEIGHT * seedScale(seed.createdAt, now);
    const { x, z } = spots[i];
    const bucket = seed.golden ? gold : grove;
    for (let k = 0; k < count; k++) {
      const onStem = k < count * 0.3;
      const y = onStem ? (k / (count * 0.3)) * height * 0.6 : height * 0.75 + gauss(rng) * height * 0.18;
      const spread = onStem ? 0.03 : height * 0.22;
      bucket.positions.push(x + gauss(rng) * spread, Math.max(0.02, y), z + gauss(rng) * spread);
      bucket.glyphs.push(ctx.atlas.indexOf(source[k % source.length]));
    }
    centers.push([x, height * 0.6, z]);
  });
  const material = (far: number, near: number): THREE.ShaderMaterial =>
    createGlyphMaterial({ texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far, near, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow });
  const sproutDay = toDays(now.getTime() / 1000);
  const layers = [
    { points: bucketPoints(grove, material(PALETTE.grove, PALETTE.groveNear), 'nursery-grove', sproutDay), count: grove.glyphs.length },
    { points: bucketPoints(gold, material(PALETTE.gold, PALETTE.gold), 'nursery-gold', sproutDay), count: gold.glyphs.length },
  ].filter((layer) => layer.count > 0);
  for (const layer of layers) scene.add(layer.points);
  return {
    seeds,
    centers,
    setDensity(fraction: number): void {
      for (const layer of layers) layer.points.geometry.setDrawRange(0, Math.max(1, Math.floor(layer.count * fraction)));
    },
  };
}

import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Seed } from '../lib/types';
import type { V3 } from './camera';
import { createGlyphMaterial } from './materials';
import { nurseryPositions, SEED_FULL_HEIGHT, seedGlyphCount, seedScale, visibleSeeds } from './nursery';
import { PALETTE } from './seasons';
import type { ViewContext } from './tree-view';

export interface NurseryView {
  seeds: Seed[];
  centers: V3[];
}

function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

export function createNursery(scene: THREE.Scene, ctx: ViewContext, allSeeds: Seed[], now: Date): NurseryView {
  const seeds = visibleSeeds(allSeeds);
  const spots = nurseryPositions(seeds.length);
  const group = new THREE.Group();
  const centers: V3[] = [];
  const grove = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.grove, near: PALETTE.groveNear, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  const gold = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.gold, near: PALETTE.gold, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  seeds.forEach((seed, i) => {
    const rng = seeded(seed.author, seed.createdAt);
    const letters = Array.from(seed.text).filter((c) => !/\s/.test(c));
    const source = letters.length ? letters : ['·'];
    const count = seedGlyphCount(seed.text);
    const height = SEED_FULL_HEIGHT * seedScale(seed.createdAt, now);
    const { x, z } = spots[i];
    const positions: number[] = [];
    const glyphs: number[] = [];
    for (let k = 0; k < count; k++) {
      const onStem = k < count * 0.3;
      const y = onStem ? (k / (count * 0.3)) * height * 0.6 : height * 0.75 + gauss(rng) * height * 0.18;
      const spread = onStem ? 0.03 : height * 0.22;
      positions.push(x + gauss(rng) * spread, Math.max(0.02, y), z + gauss(rng) * spread);
      glyphs.push(ctx.atlas.indexOf(source[k % source.length]));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
    geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute(Array(count).fill(0), 1));
    geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(Array(count).fill(1), 1));
    group.add(new THREE.Points(geometry, seed.golden ? gold : grove));
    centers.push([x, height * 0.6, z]);
  });
  scene.add(group);
  return { seeds, centers };
}

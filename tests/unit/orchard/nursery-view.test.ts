import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Seed } from '../../../src/lib/types';
import { toDays } from '../../../src/orchard/growth';
import { bucketPoints, createNursery } from '../../../src/orchard/nursery-view';
import { PALETTE } from '../../../src/orchard/seasons';
import { fakeViewContext } from './fake-view-context';

const NOW = new Date('2026-12-14T00:00:00Z');
const seed = (i: number, golden = false): Seed => ({ author: `a${i}`, text: 'plant a seed here', createdAt: '2026-12-01T00:00:00Z', golden });
const material = () => new THREE.ShaderMaterial();

describe('bucketPoints', () => {
  const cluster = (x: number, glyph: number, n: number) => ({
    positions: Array.from({ length: n }, (_, i) => [x, i, 0]).flat(),
    glyphs: Array<number>(n).fill(glyph),
    tints: Array<number>(n).fill(0),
  });
  const left = cluster(0, 1, 100);
  const right = cluster(100, 2, 100);
  const bucket = { positions: [...left.positions, ...right.positions], glyphs: [...left.glyphs, ...right.glyphs], tints: [...left.tints, ...right.tints] };

  it('keeps every position paired with its own glyph through the shuffle', () => {
    // #when
    const points = bucketPoints(bucket, material(), 'pairing', 0);
    const positions = points.geometry.attributes.position.array as Float32Array;
    const glyphs = points.geometry.attributes.aGlyph.array as Float32Array;

    // #then
    for (let i = 0; i < glyphs.length; i++) expect(glyphs[i]).toBe(positions[i * 3] === 0 ? 1 : 2);
  });

  it('keeps every point exactly once', () => {
    // #when
    const points = bucketPoints(bucket, material(), 'once', 0);
    const positions = points.geometry.attributes.position.array as Float32Array;

    // #then
    const seen = Array.from({ length: 200 }, (_, i) => `${positions[i * 3]},${positions[i * 3 + 1]}`);
    expect(new Set(seen).size).toBe(200);
  });

  it('thins every cluster evenly, because the shuffle spreads each one through the whole range', () => {
    // #when
    const points = bucketPoints(bucket, material(), 'thinning', 0);
    const positions = points.geometry.attributes.position.array as Float32Array;
    const firstHalf = Array.from({ length: 100 }, (_, i) => positions[i * 3]);

    // #then
    const fromLeft = firstHalf.filter((x) => x === 0).length;
    expect(fromLeft).toBeGreaterThan(30);
    expect(fromLeft).toBeLessThan(70);
  });

  it('gives every point the birth day it was built with', () => {
    // #when
    const points = bucketPoints(bucket, material(), 'birth', 123.5);

    // #then
    expect(Array.from(points.geometry.attributes.aBirth.array)).toEqual(Array<number>(200).fill(123.5));
  });
});

describe('the nursery view', () => {
  const grow = (seeds: Seed[]) => {
    const scene = new THREE.Scene();
    const nursery = createNursery(scene, fakeViewContext(), seeds, NOW);
    return { scene, nursery, layers: scene.children as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] };
  };

  it('draws grove and golden seeds together in one layer', () => {
    // #when
    const { layers } = grow([seed(0), seed(1, true), seed(2)]);

    // #then
    expect(layers).toHaveLength(1);
  });

  it('tints exactly the golden seed glyphs gold', () => {
    // #given
    const grove = grow([seed(0)]).layers[0].geometry.attributes.position.count;

    // #when
    const { layers } = grow([seed(0), seed(1, true)]);
    const tint = Array.from(layers[0].geometry.attributes.aTint.array);

    // #then
    expect([tint.filter((t) => t === 0).length, tint.filter((t) => t === 1).length]).toEqual([grove, tint.length - grove]);
  });

  it('colors the golden seeds with the gold of the palette', () => {
    // #when
    const { layers } = grow([seed(1, true)]);

    // #then
    expect(layers[0].material.uniforms.uTintColor.value.getHex()).toBe(PALETTE.gold);
  });

  it('keeps the seeds out of the replay until its clock reaches today', () => {
    // #when
    const { layers } = grow([seed(0), seed(1, true)]);

    // #then
    for (const layer of layers) {
      const births = Array.from(layer.geometry.attributes.aBirth.array);
      expect(new Set(births)).toEqual(new Set([Math.fround(toDays(NOW.getTime() / 1000))]));
    }
  });

  it('thins a layer to a share of its points and never to nothing', () => {
    // #given
    const { nursery, layers } = grow(Array.from({ length: 10 }, (_, i) => seed(i)));
    const total = layers[0].geometry.attributes.position.count;

    // #when
    nursery.setDensity(0.5);
    const half = layers[0].geometry.drawRange.count;
    nursery.setDensity(0);

    // #then
    expect(half).toBe(Math.floor(total * 0.5));
    expect(layers[0].geometry.drawRange.count).toBe(1);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createAtmosphereView, FOREST_LAYER, FOREST_SPACING, forestTreeCount, MAX_FOREST_POINTS, MAX_FOREST_TREES, MIN_FOREST_TREES, ringPoint,
} from '../../../src/orchard/atmosphere-view';
import { atmosphereFor } from '../../../src/orchard/atmosphere';
import { fakeViewContext } from './fake-view-context';

const forestPointCount = (radius: number, isPhone: boolean): number => {
  const scene = new THREE.Scene();
  createAtmosphereView(scene, fakeViewContext(), isPhone, radius);
  return (scene.getObjectByName(FOREST_LAYER) as THREE.Points).geometry.attributes.position.count;
};

describe('the horizon ring', () => {
  it('spaces the trees one forest spacing apart along the circle', () => {
    // #given
    const radius = 113;

    // #when
    const arcPerTree = (2 * Math.PI * radius) / forestTreeCount(radius);

    // #then
    expect(Math.abs(arcPerTree - FOREST_SPACING)).toBeLessThan(FOREST_SPACING / 2);
  });

  it('never drops below a sparse ring for a tiny orchard', () => {
    // #then
    expect(forestTreeCount(1)).toBe(MIN_FOREST_TREES);
  });

  it('caps the ring however large the orchard grows', () => {
    // #then
    expect(forestTreeCount(1_000_000)).toBe(MAX_FOREST_TREES);
  });

  it('keeps the forest within its point budget for a huge orchard on a laptop and a phone', () => {
    // #then
    expect(forestPointCount(1_000_000, false)).toBeLessThanOrEqual(MAX_FOREST_POINTS);
    expect(forestPointCount(1_000_000, true)).toBeLessThanOrEqual(MAX_FOREST_POINTS);
  });

  it('places angle 0 due north (-z)', () => {
    // #when
    const p = ringPoint(100, 0);

    // #then
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-100);
  });

  it('closes the ring with no larger gap at the seam than between neighbors', () => {
    // #given
    const trees = forestTreeCount(113);
    const at = (k: number) => ringPoint(113, (k / trees) * Math.PI * 2);

    // #when
    const gap = (a: number, b: number) => Math.hypot(at(a).x - at(b).x, at(a).z - at(b).z);

    // #then
    expect(gap(trees - 1, 0)).toBeCloseTo(gap(0, 1));
  });
});

describe('the sky layers following the camera', () => {
  const setup = () => {
    const scene = new THREE.Scene();
    const view = createAtmosphereView(scene, fakeViewContext(), false, 100);
    return { scene, view };
  };

  it('keeps the forest fixed in the world while the camera moves in x and z', () => {
    // #given
    const { scene, view } = setup();
    const forest = scene.getObjectByName(FOREST_LAYER) as THREE.Points;

    // #when
    view.follow(40, -25);

    // #then
    expect(forest.parent?.position.x).toBeCloseTo(0);
    expect(forest.parent?.position.z).toBeCloseTo(0);
  });

  it('carries the star dome nearly with the camera in z as well as x', () => {
    // #given
    const { scene, view } = setup();

    // #when
    view.follow(0, 500);

    // #then
    const dome = scene.children.find((c) => c !== scene.getObjectByName(FOREST_LAYER)?.parent && c instanceof THREE.Group);
    expect(dome?.position.z).toBeCloseTo(500 * 0.98);
  });

  it('turns the moon toward the camera in the layer own coordinates wherever the camera is', () => {
    // #given
    const { scene, view } = setup();
    const night = new Date(2026, 5, 1, 22, 0);
    view.follow(500, 300);

    // #when
    view.apply(atmosphereFor(night));
    scene.updateMatrixWorld(true);

    // #then
    const holder = scene.children.flatMap((g) => g.children).find((c) => c instanceof THREE.Group && c.children.length === 2) as THREE.Group;
    const facing = holder.getWorldDirection(new THREE.Vector3());
    const toCenter = new THREE.Vector3(-holder.position.x, 0, -holder.position.z).normalize();
    expect(facing.x).toBeCloseTo(toCenter.x, 3);
    expect(facing.z).toBeCloseTo(toCenter.z, 3);
  });
});

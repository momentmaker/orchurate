import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyPhoneDetail, type DetailView } from '../../../src/orchard/phone-detail';

const RANGES = { branches: 90, layers: 60, nearest: 4 };

function tree(x: number): DetailView & { frost: THREE.Points } {
  const group = new THREE.Group();
  const points = new THREE.Points();
  const branches = new THREE.LineSegments();
  const frost = new THREE.Points();
  group.add(branches, points, frost);
  group.position.set(x, 0, 0);
  return { group, points, branches, frost };
}

const camera = new THREE.PerspectiveCamera();
const drawn = (o: THREE.Object3D): boolean => o.visible && camera.layers.test(o.layers);

describe('phone detail by distance', () => {
  it('draws only the glyphs of a tree beyond the detail range', () => {
    // #given
    const far = tree(RANGES.branches + 10);

    // #when
    applyPhoneDetail([far], camera.position, RANGES);

    // #then
    expect([drawn(far.points), drawn(far.branches), drawn(far.frost)]).toEqual([true, false, false]);
  });

  it('keeps the branches but drops the extra layers of a tree between the two ranges', () => {
    // #given
    const middle = tree((RANGES.layers + RANGES.branches) / 2);

    // #when
    applyPhoneDetail([middle], camera.position, RANGES);

    // #then
    expect([drawn(middle.points), drawn(middle.branches), drawn(middle.frost)]).toEqual([true, true, false]);
  });

  it('draws every layer of a tree within the detail range', () => {
    // #given
    const near = tree(RANGES.layers - 10);

    // #when
    applyPhoneDetail([near], camera.position, RANGES);

    // #then
    expect([drawn(near.points), drawn(near.branches), drawn(near.frost)]).toEqual([true, true, true]);
  });

  it('brings back the detail of a tree the camera walks up to', () => {
    // #given
    const view = tree(RANGES.branches + 10);
    applyPhoneDetail([view], camera.position, RANGES);

    // #when
    view.group.position.set(RANGES.layers - 10, 0, 0);
    applyPhoneDetail([view], camera.position, RANGES);

    // #then
    expect(drawn(view.frost)).toBe(true);
  });

  it('leaves a layer that Watch it grow hid hidden when its tree comes into range', () => {
    // #given
    const view = tree(RANGES.layers - 10);
    view.frost.visible = false;

    // #when
    applyPhoneDetail([view], camera.position, RANGES);

    // #then
    expect(view.frost.visible).toBe(false);
  });
});

describe('phone detail in a crowded orchard', () => {
  it('draws branches only on the nearest trees, however many stand within range', () => {
    // #given
    const trees = [5, 12, 18, 24, 30, 36, 42].map(tree);

    // #when
    applyPhoneDetail(trees, camera.position, RANGES);

    // #then
    expect(trees.map((t) => drawn(t.branches))).toEqual([true, true, true, true, false, false, false]);
  });

  it('draws the extra layers only on the nearest trees, however many stand within range', () => {
    // #given
    const trees = [42, 5, 36, 12, 30, 18, 24].map(tree);

    // #when
    applyPhoneDetail(trees, camera.position, RANGES);

    // #then
    expect(trees.map((t) => drawn(t.frost))).toEqual([false, true, false, true, false, true, true]);
  });
});

describe('phone detail and the way the camera faces', () => {
  it('gives detail to the trees ahead before a nearer tree behind the camera', () => {
    // #given
    const behind = tree(-4);
    const ahead = [10, 20, 30].map(tree);
    const forward = new THREE.Vector3(1, 0, 0);

    // #when
    applyPhoneDetail([behind, ...ahead], camera.position, RANGES, forward);

    // #then
    expect([behind, ...ahead].map((t) => drawn(t.branches))).toEqual([false, true, true, true]);
  });
});

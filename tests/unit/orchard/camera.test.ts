import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import {
  CAMERA_DISTANCE, clampTarget, directionOf, distanceScaleFor, indexForScroll, LOOK_HEIGHT, leanDirection,
  pointerLean, scrollForIndex, stationPoses, stepSway, VFOV_DEG, type V3,
} from '../../../src/orchard/camera';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const stations = layout.stations;
const ASPECT = 16 / 10;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.sqrt(dot(a, a));
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, dot(a, b) / (len(a) * len(b))));

describe('camera easing and scroll mapping', () => {
  it('clamps targets to the stations', () => {
    // #then
    expect(clampTarget(-1, 3)).toBe(0);
    expect(clampTarget(9, 3)).toBe(2);
    expect(clampTarget(5, 0)).toBe(0);
  });

  it('round-trips scroll positions and station indices', () => {
    // #when
    const y = scrollForIndex(3, 8, 0, 4000, 800);

    // #then
    expect(indexForScroll(y, 8, 0, 4000, 800)).toBeCloseTo(3);
  });

  it('fades sway in when idle and out on input', () => {
    // #then
    expect(stepSway(0, true, 1)).toBeGreaterThan(0);
    expect(stepSway(1, false, 1)).toBeLessThan(1);
  });
});

describe('stationPoses', () => {
  it('stands outside a tree, looking at it, when exactly at its station', () => {
    // #given
    const st = stations[2];
    if (st.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const pose = stationPoses(stations, ASPECT)[2];

    // #then
    expect(pose.lookAt).toEqual([st.tree.x, LOOK_HEIGHT, st.tree.z]);
    expect(Math.hypot(pose.position[0] - st.tree.x, pose.position[2] - st.tree.z)).toBeCloseTo(CAMERA_DISTANCE);
    expect(pose.position[0] - st.tree.x).toBeCloseTo(st.outward.x * CAMERA_DISTANCE);
  });

  it('opens with the first tree right of center', () => {
    // #given
    const first = stations[1];
    if (first.kind !== 'tree') throw new Error('expected a tree station');
    const pose = stationPoses(stations, ASPECT)[0];
    const forward = directionOf(pose.position, pose.lookAt);
    const right: V3 = [-forward[2], 0, forward[0]];

    // #when
    const side = dot(sub([first.tree.x, 0, first.tree.z], pose.position), right);

    // #then
    expect(side).toBeGreaterThan(0);
  });

  it('frames every tree from the clearing on wide and tall screens', () => {
    for (const aspect of [0.46, 1, 1.9]) {
      // #given
      const pose = stationPoses(stations, aspect)[stations.length - 1];
      const forward = directionOf(pose.position, pose.lookAt);
      const halfV = (VFOV_DEG / 2) * (Math.PI / 180);
      const half = Math.min(halfV, Math.atan(Math.tan(halfV) * aspect));

      // #when
      const widest = Math.max(...layout.positions.map((p) => angle(sub([p.x, 0, p.z], pose.position), forward)));

      // #then
      expect(widest).toBeLessThan(half);
    }
  });

  it('stays finite at the clearing before the canvas has a size', () => {
    // #given
    const pose = stationPoses(stations, 0)[stations.length - 1];

    // #when
    const finite = [...pose.position, ...pose.lookAt].every(Number.isFinite);

    // #then
    expect(finite).toBe(true);
  });

  it('survives an orchard with no trees', () => {
    // #given
    const empty = layoutSpiral([]).stations;

    // #when
    const pose = stationPoses(empty, ASPECT)[0];

    // #then
    expect(pose.position.every(Number.isFinite)).toBe(true);
    expect(pose.lookAt.every(Number.isFinite)).toBe(true);
  });
});

describe('camera helpers', () => {
  it('pulls the camera back on tall screens, up to a cap', () => {
    // #then
    expect(distanceScaleFor(1.6)).toBe(1);
    expect(distanceScaleFor(0.6)).toBeGreaterThan(1.2);
    expect(distanceScaleFor(0.1)).toBe(1.7);
  });

  it('leans right for positive yaw and up for positive pitch', () => {
    // #when
    const right = leanDirection([0, 0, -1], 0.1, 0);
    const up = leanDirection([0, 0, -1], 0, 0.1);

    // #then
    expect(right[0]).toBeGreaterThan(0);
    expect(up[1]).toBeGreaterThan(0);
  });

  it('leans toward the pointer by at most 3° yaw and 2° pitch', () => {
    // #when
    const lean = pointerLean(1, 1);

    // #then
    expect(lean.yaw).toBeCloseTo((3 * Math.PI) / 180);
    expect(lean.pitch).toBeCloseTo((-2 * Math.PI) / 180);
  });
});

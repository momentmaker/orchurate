import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import {
  CAMERA_DISTANCE, clampTarget, directionOf, distanceScaleFor, indexForScroll, LOOK_HEIGHT, leanDirection, limitTurn, ORBIT_DEG,
  pointerLean, scrollForIndex, stationPose, stepCamera, stepSway, VFOV_DEG, type V3,
} from '../../../src/orchard/camera';
import { layoutSpiral, type Station } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const stations = layout.stations;
const opts = { aspect: 16 / 10, reducedMotion: false };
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

  it('eases toward the target without overshooting', () => {
    // #given
    let s = { t: 0, target: 2 };

    // #when
    for (let i = 0; i < 60; i++) s = stepCamera(s, 1 / 60);

    // #then
    expect(s.t).toBeGreaterThan(1.9);
    expect(s.t).toBeLessThanOrEqual(2);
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

const shiftStation = (s: Station, dx: number, dz: number): Station => {
  const by = (p: { x: number; z: number }) => ({ x: p.x + dx, z: p.z + dz });
  if (s.kind === 'opening') return { ...s, anchor: by(s.anchor) };
  if (s.kind === 'tree') return { ...s, tree: by(s.tree) };
  return { ...s, center: by(s.center) };
};

describe('stationPose', () => {
  it('stands outside a tree, looking at it, when exactly at its station', () => {
    // #given
    const st = stations[2];
    if (st.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const pose = stationPose(2, stations, opts);

    // #then
    expect(pose.lookAt).toEqual([st.tree.x, LOOK_HEIGHT, st.tree.z]);
    expect(Math.hypot(pose.position[0] - st.tree.x, pose.position[2] - st.tree.z)).toBeCloseTo(CAMERA_DISTANCE);
    expect(pose.position[0] - st.tree.x).toBeCloseTo(st.outward.x * CAMERA_DISTANCE);
  });

  it('orbits part way around the tree while lingering at it', () => {
    // #given
    const st = stations[2];
    if (st.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const pose = stationPose(2.1, stations, opts);
    const offset: V3 = [pose.position[0] - st.tree.x, 0, pose.position[2] - st.tree.z];

    // #then
    expect(angle(offset, [st.outward.x, 0, st.outward.z])).toBeCloseTo(0.1 * 2 * ((ORBIT_DEG * Math.PI) / 180), 5);
    expect(len(offset)).toBeCloseTo(CAMERA_DISTANCE);
  });

  it('never jumps between neighboring scroll positions', () => {
    // #given
    let previous = stationPose(0, stations, opts);
    let largest = 0;

    // #when
    for (let t = 0.01; t <= stations.length - 1; t += 0.01) {
      const pose = stationPose(t, stations, opts);
      largest = Math.max(largest, len(sub(pose.position, previous.position)));
      previous = pose;
    }

    // #then
    expect(largest).toBeLessThan(3);
  });

  it('opens with the first tree right of center', () => {
    // #given
    const first = stations[1];
    if (first.kind !== 'tree') throw new Error('expected a tree station');
    const pose = stationPose(0, stations, opts);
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
      const pose = stationPose(stations.length - 1, stations, { aspect, reducedMotion: false });
      const forward = directionOf(pose.position, pose.lookAt);
      const halfV = (VFOV_DEG / 2) * (Math.PI / 180);
      const half = Math.min(halfV, Math.atan(Math.tan(halfV) * aspect));

      // #when
      const widest = Math.max(...layout.positions.map((p) => angle(sub([p.x, 0, p.z], pose.position), forward)));

      // #then
      expect(widest).toBeLessThan(half);
    }
  });

  it('snaps to the nearest station without orbiting under reduced motion', () => {
    // #when
    const pose = stationPose(2.4, stations, { ...opts, reducedMotion: true });

    // #then
    expect(pose).toEqual(stationPose(2, stations, opts));
  });

  it('stays finite at the clearing before the canvas has a size', () => {
    // #given
    const pose = stationPose(stations.length - 1, stations, { aspect: 0, reducedMotion: false });

    // #when
    const finite = [...pose.position, ...pose.lookAt].every(Number.isFinite);

    // #then
    expect(finite).toBe(true);
  });

  it('survives an orchard with no trees', () => {
    // #given
    const empty = layoutSpiral([]).stations;

    // #when
    const pose = stationPose(0.5, empty, opts);

    // #then
    expect(pose.position.every(Number.isFinite)).toBe(true);
    expect(pose.lookAt.every(Number.isFinite)).toBe(true);
  });

  it('walks an orchard of one tree from the opening to the clearing', () => {
    // #given
    const one = layoutSpiral([project('solo', 1)]);
    const tree = one.stations[1];
    if (tree.kind !== 'tree') throw new Error('expected a tree station');

    // #when
    const poses = [0, 0.5, 1, 1.5, 2].map((t) => stationPose(t, one.stations, opts));

    // #then
    expect(poses.every((p) => [...p.position, ...p.lookAt].every(Number.isFinite))).toBe(true);
    expect(poses[2].lookAt).toEqual([tree.tree.x, LOOK_HEIGHT, tree.tree.z]);
  });

  it('blends around the spiral center rather than the world origin', () => {
    // #given
    const dx = 40;
    const dz = -25;
    const shifted = stations.map((s) => shiftStation(s, dx, dz));

    // #when
    const drift = [0.5, 2.5, stations.length - 1.5].map((t) => {
      const home = stationPose(t, stations, opts);
      const away = stationPose(t, shifted, opts);
      return len(sub(away.position, [home.position[0] + dx, home.position[1], home.position[2] + dz]));
    });

    // #then
    drift.forEach((d) => expect(d).toBeCloseTo(0, 6));
  });
});

describe('camera helpers', () => {
  it('pulls the camera back on tall screens, up to a cap', () => {
    // #then
    expect(distanceScaleFor(1.6)).toBe(1);
    expect(distanceScaleFor(0.6)).toBeGreaterThan(1.2);
    expect(distanceScaleFor(0.1)).toBe(1.7);
  });

  it('turns by at most the allowed angle', () => {
    // #when
    const turned = limitTurn([0, 0, -1], [1, 0, 0], 0.2);

    // #then
    expect(angle(turned, [0, 0, -1])).toBeCloseTo(0.2);
    const within = limitTurn([0, 0, -1], [0.05, 0, -1], 0.2);
    [0.05, 0, -1].forEach((v, k) => expect(within[k]).toBeCloseTo(v / Math.hypot(0.05, 1), 10));
  });

  it('falls back to the target when the current heading is not a number', () => {
    // #when
    const turned = limitTurn([Number.NaN, Number.NaN, Number.NaN], [0, 0, -1], 0.2);

    // #then
    expect(turned).toEqual([0, 0, -1]);
  });

  it('turns by the allowed angle when the target is directly behind', () => {
    // #when
    const turned = limitTurn([0, 0, -1], [0, 0, 1], 0.2);

    // #then
    expect(angle(turned, [0, 0, -1])).toBeCloseTo(0.2);
  });

  it('turns right and stays level when a level heading reverses', () => {
    // #when
    const turned = limitTurn([0, 0, -1], [0, 0, 1], 0.2);

    // #then
    expect(turned[0]).toBeCloseTo(Math.sin(0.2), 10);
    expect(turned[1]).toBeCloseTo(0, 10);
    expect(turned[2]).toBeCloseTo(-Math.cos(0.2), 10);
  });

  it.each([89.9, 89.43, 60, -60, -89.9])('turns by the full cap when the target is directly behind a heading at %s° elevation', (deg) => {
    // #given
    const e = (deg * Math.PI) / 180;
    const heading: V3 = [0.3 * Math.cos(e), Math.sin(e), -Math.sqrt(0.91) * Math.cos(e)];
    const behind: V3 = [-heading[0], -heading[1], -heading[2]];
    const cap = 1.6 * 0.1;

    // #when
    const turned = limitTurn(heading, behind, cap);

    // #then
    expect(len(turned)).toBeCloseTo(1, 10);
    expect(angle(turned, heading)).toBeCloseTo(cap, 6);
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

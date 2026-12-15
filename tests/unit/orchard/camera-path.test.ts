import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { stationPoses, type V3 } from '../../../src/orchard/camera';
import { createCameraPath } from '../../../src/orchard/camera-path';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const ASPECT = 16 / 10;
const path = createCameraPath(layout.stations, ASPECT);
const last = layout.stations.length - 1;
const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const gazeAt = (t: number, lookAhead = true): V3 => {
  const pose = path.poseAt(t, lookAhead);
  return unit([pose.lookAt[0] - pose.position[0], pose.lookAt[1] - pose.position[1], pose.lookAt[2] - pose.position[2]]);
};
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

describe('camera path', () => {
  it('passes through every station viewpoint', () => {
    // #given
    const poses = stationPoses(layout.stations, ASPECT);

    // #then
    poses.forEach((pose, k) => expect(dist(path.positionAt(k), pose.position)).toBeLessThan(1e-6));
  });

  it('covers equal distances in equal steps between two trees', () => {
    // #when
    const steps = Array.from({ length: 20 }, (_, i) => dist(path.positionAt(2 + i / 20), path.positionAt(2 + (i + 1) / 20)));
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;

    // #then
    steps.forEach((s) => expect(Math.abs(s - mean) / mean).toBeLessThan(0.05));
  });

  it('never jumps between neighboring positions anywhere on the walk', () => {
    // #when
    let worst = 0;
    for (let t = 0; t < last; t += 0.001) worst = Math.max(worst, dist(path.positionAt(t), path.positionAt(t + 0.001)));

    // #then
    expect(worst).toBeLessThan(0.25);
  });

  it('turns the view smoothly everywhere, walking forward or back', () => {
    // #when
    let worst = 0;
    for (let t = 0; t < last; t += 0.002) worst = Math.max(worst, angle(gazeAt(t), gazeAt(t + 0.002)));

    // #then
    expect(worst).toBeLessThan(0.05);
  });

  it('looks straight at a tree when standing at its station', () => {
    // #given
    const pose = stationPoses(layout.stations, ASPECT)[3];
    const toTree = unit([pose.lookAt[0] - pose.position[0], pose.lookAt[1] - pose.position[1], pose.lookAt[2] - pose.position[2]]);

    // #then
    expect(angle(gazeAt(3), toTree)).toBeLessThan(1e-6);
  });

  it('looks along the path midway between two trees', () => {
    // #given
    const a = path.positionAt(2.49);
    const b = path.positionAt(2.51);
    const tangent = unit([b[0] - a[0], 0, b[2] - a[2]]);

    // #when
    const gaze = gazeAt(2.5);

    // #then
    expect(gaze[0] * tangent[0] + gaze[2] * tangent[2]).toBeGreaterThan(0.95);
  });

  it('starts the rise into the clearing gently', () => {
    // #given
    const k = last - 1;

    // #when
    const firstTenth = dist(path.positionAt(k), path.positionAt(k + 0.1));

    // #then
    expect(firstTenth).toBeLessThan(0.05 * path.segmentLength(k));
  });

  it('knows which stretches are walks between two trees', () => {
    // #then
    expect([path.walking(0.5), path.walking(2.5), path.walking(last - 0.5)]).toEqual([false, true, false]);
  });

  it('survives an orchard with no trees', () => {
    // #given
    const empty = createCameraPath(layoutSpiral([]).stations, ASPECT);

    // #when
    const poses = [0, 0.5, 1].map((t) => empty.poseAt(t));

    // #then
    poses.forEach((p) => expect([...p.position, ...p.lookAt].every(Number.isFinite)).toBe(true));
  });

  it('stays finite before the canvas has a size', () => {
    // #given
    const sizeless = createCameraPath(layout.stations, 0);

    // #when
    const pose = sizeless.poseAt(last - 0.3);

    // #then
    expect([...pose.position, ...pose.lookAt].every(Number.isFinite)).toBe(true);
  });

  it('keeps a gliding view on the trees midway between two of them', () => {
    // #given
    const poses = stationPoses(layout.stations, ASPECT);
    const position = path.positionAt(2.5);
    const between: V3 = [
      (poses[2].lookAt[0] + poses[3].lookAt[0]) / 2,
      (poses[2].lookAt[1] + poses[3].lookAt[1]) / 2,
      (poses[2].lookAt[2] + poses[3].lookAt[2]) / 2,
    ];

    // #when
    const gaze = gazeAt(2.5, false);

    // #then
    expect(angle(gaze, unit([between[0] - position[0], between[1] - position[1], between[2] - position[2]]))).toBeLessThan(1e-6);
  });

  it('turns a gliding view smoothly everywhere', () => {
    // #when
    let worst = 0;
    for (let t = 0; t < last; t += 0.002) worst = Math.max(worst, angle(gazeAt(t, false), gazeAt(t + 0.002, false)));

    // #then
    expect(worst).toBeLessThan(0.05);
  });
});

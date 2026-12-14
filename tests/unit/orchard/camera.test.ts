import { describe, expect, it } from 'vitest';
import {
  CAMERA_DISTANCE, CAMERA_HEIGHT, LOOK_HEIGHT, cameraPose, clampTarget, indexForScroll, pointOnPath, scrollForIndex, stepCamera,
  stepSway,
} from '../../../src/orchard/camera';

const positions = [{ x: 0, z: 0 }, { x: 10, z: 2 }, { x: 20, z: 0 }];

describe('camera', () => {
  it('clamps targets to the path', () => {
    expect(clampTarget(-1, 3)).toBe(0);
    expect(clampTarget(9, 3)).toBe(2);
    expect(clampTarget(5, 0)).toBe(0);
  });

  it('eases toward the target without overshooting', () => {
    // #given
    let s = { t: 0, target: 2 };
    let previous = 0;

    // #when / #then
    for (let i = 0; i < 60; i++) {
      s = stepCamera(s, 1 / 60);
      expect(s.t).toBeGreaterThanOrEqual(previous);
      expect(s.t).toBeLessThanOrEqual(2);
      previous = s.t;
    }
    expect(s.t).toBeGreaterThan(1.9);
  });

  it('interpolates points on the path', () => {
    expect(pointOnPath(1, positions)).toEqual({ x: 10, z: 2 });
    expect(pointOnPath(0.5, positions)).toEqual({ x: 5, z: 1 });
    expect(pointOnPath(5, positions)).toEqual({ x: 20, z: 0 });
  });

  it('frames an 11-unit tree inside a 50° view', () => {
    // #given
    const halfView = Math.tan((25 * Math.PI) / 180) * CAMERA_DISTANCE;

    // #then
    expect(LOOK_HEIGHT + halfView).toBeGreaterThan(11);
    expect(LOOK_HEIGHT - halfView).toBeLessThan(0);
  });

  it('looks at the tree from in front', () => {
    // #when
    const pose = cameraPose(1, positions, 0);

    // #then
    expect(pose.position).toEqual([10, CAMERA_HEIGHT, 2 + CAMERA_DISTANCE]);
    expect(pose.lookAt).toEqual([10, LOOK_HEIGHT, 2]);
  });

  it('maps scroll position to tree index and back', () => {
    // #given
    const top = 100;
    const height = 3000;
    const vh = 1000;

    // #then
    expect(indexForScroll(top, 3, top, height, vh)).toBe(0);
    expect(indexForScroll(top + 2000, 3, top, height, vh)).toBe(2);
    expect(scrollForIndex(1, 3, top, height, vh)).toBe(top + 1000);
    expect(indexForScroll(scrollForIndex(1, 3, top, height, vh), 3, top, height, vh)).toBe(1);
  });

  it('eases the idle sway in and out instead of jumping', () => {
    // #given
    let amplitude = 0;

    // #when
    amplitude = stepSway(amplitude, true, 1 / 60);

    // #then
    expect(amplitude).toBeLessThan(0.05);
    for (let i = 0; i < 300; i++) amplitude = stepSway(amplitude, true, 1 / 60);
    expect(amplitude).toBeGreaterThan(0.9);
    const released = stepSway(amplitude, false, 1 / 60);
    expect(amplitude - released).toBeLessThan(0.05);
  });

  it('does not divide by zero with a single tree', () => {
    expect(indexForScroll(500, 1, 0, 1000, 1000)).toBe(0);
    expect(scrollForIndex(0, 1, 40, 1000, 1000)).toBe(40);
  });

  it('pulls back and up for wide shots', () => {
    expect(cameraPose(1, positions, 0, 2).position).toEqual([10, CAMERA_HEIGHT + 2, 2 + CAMERA_DISTANCE * 2]);
  });
});

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MOTE_SHARE, WEATHER_RADIUS } from '../../../src/orchard/weather';
import { createWeatherView } from '../../../src/orchard/weather-view';
import { fakeViewContext } from './fake-view-context';

const FRAME = 1 / 60;

function setup(options: { isPhone?: boolean; reducedMotion?: boolean } = {}) {
  const scene = new THREE.Scene();
  const view = createWeatherView(scene, fakeViewContext(), options.isPhone ?? false, options.reducedMotion ?? false);
  const points = scene.children[0] as THREE.Points;
  const positions = points.geometry.attributes.position.array as Float32Array;
  const drawn = (): number => points.geometry.drawRange.count;
  const horizontalReach = (cx: number, cz: number, n = drawn()): number => {
    let reach = 0;
    for (let i = 0; i < n; i++) reach = Math.max(reach, Math.hypot(positions[i * 3] - cx, positions[i * 3 + 2] - cz));
    return reach;
  };
  return { view, points, positions, drawn, horizontalReach };
}

describe('the weather view', () => {
  it('keeps every particle within the cylinder around a camera that keeps moving', () => {
    // #given
    const { view, horizontalReach } = setup();
    view.apply('leaves');

    // #when
    for (let k = 0; k < 300; k++) view.update(FRAME * 4, k * FRAME * 4, k * 0.9, -k * 0.7);

    // #then
    expect(horizontalReach(299 * 0.9, -299 * 0.7)).toBeLessThanOrEqual(WEATHER_RADIUS + 1e-3);
  });

  it('re-seeds particles that join the draw range around where the camera is now', () => {
    // #given
    const { view, drawn, horizontalReach } = setup();
    view.apply('snow');
    view.update(FRAME, 0, 1000, 1000);
    view.setDensity(0.1);
    view.update(FRAME, 1, 2000, -500);

    // #when
    view.setDensity(1);

    // #then
    expect(drawn()).toBe(600);
    expect(horizontalReach(2000, -500)).toBeLessThanOrEqual(WEATHER_RADIUS + 1e-3);
  });

  it('draws nothing for fireflies under reduced motion', () => {
    // #given
    const { view, drawn } = setup({ reducedMotion: true });

    // #when
    view.apply('fireflies');

    // #then
    expect(drawn()).toBe(0);
  });

  it('does not re-roll the particles when the same kind is applied again', () => {
    // #given
    const { view, positions } = setup();
    view.apply('snow');
    view.update(0, 0, 5, 5);
    const before = Array.from(positions);

    // #when
    view.apply('snow');

    // #then
    expect(Array.from(positions)).toEqual(before);
  });

  it('keeps particles still between frames when time does not advance', () => {
    // #given
    const { view, positions } = setup({ reducedMotion: true });
    view.apply('snow');
    view.update(0, 0, 30, -20);
    const first = Array.from(positions);

    // #when
    view.update(0, 0, 30, -20);

    // #then
    expect(Array.from(positions)).toEqual(first);
  });

  it('respreads the particles around the camera when the kind changes', () => {
    // #given
    const { view, horizontalReach } = setup();
    view.apply('snow');
    view.update(FRAME, 0, 400, 400);

    // #when
    view.apply('petals');

    // #then
    expect(horizontalReach(400, 400, 600)).toBeLessThanOrEqual(WEATHER_RADIUS + 1e-3);
  });

  it('tints the mote share of particles and keeps them from falling', () => {
    // #given
    const { view, points, positions } = setup();
    view.apply('snow', MOTE_SHARE);
    view.update(0, 0, 0, 0);
    const tint = points.geometry.attributes.aTint.array as Float32Array;
    const moteIndex = Array.from(tint).findIndex((v) => v === 1);
    const heightBefore = positions[moteIndex * 3 + 1];

    // #when
    view.update(1, 1, 0, 0);

    // #then
    expect(moteIndex).toBeGreaterThanOrEqual(0);
    expect(Math.abs(positions[moteIndex * 3 + 1] - heightBefore)).toBeLessThan(0.05);
  });
});

import { describe, expect, it } from 'vitest';
import { ANOMALY_RADIUS_PX, anomalyHit } from '../../../src/orchard/anomaly';

const projected = { x: 100, y: 100, visible: true };

describe('anomalyHit', () => {
  it('hits within the radius when the camera is at the tree', () => {
    // #then
    expect(anomalyHit({ x: 100 + ANOMALY_RADIUS_PX, y: 100 }, projected, 3, 3)).toBe(true);
  });

  it('misses outside the radius', () => {
    // #then
    expect(anomalyHit({ x: 100 + ANOMALY_RADIUS_PX + 1, y: 100 }, projected, 3, 3)).toBe(false);
  });

  it('only counts when the camera is within one tree', () => {
    // #then
    expect(anomalyHit({ x: 100, y: 100 }, projected, 3, 1.9)).toBe(false);
    expect(anomalyHit({ x: 100, y: 100 }, projected, 3, 2)).toBe(true);
  });

  it('ignores a glyph behind the camera', () => {
    // #then
    expect(anomalyHit({ x: 100, y: 100 }, { ...projected, visible: false }, 3, 3)).toBe(false);
  });
});

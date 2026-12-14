import { describe, expect, it } from 'vitest';
import { FOREST_SPACING, forestTreeCount, ringPoint } from '../../../src/orchard/atmosphere-view';

describe('the horizon ring', () => {
  it('fills the whole circle at the forest spacing', () => {
    // #when
    const count = forestTreeCount(113);

    // #then
    expect(count).toBe(Math.round((2 * Math.PI * 113) / FOREST_SPACING));
  });

  it('never drops below a sparse ring for a tiny orchard', () => {
    // #then
    expect(forestTreeCount(1)).toBe(24);
  });

  it('places angle 0 due north (-z)', () => {
    // #when
    const p = ringPoint(100, 0);

    // #then
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-100);
  });
});

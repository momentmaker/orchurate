import { describe, expect, it } from 'vitest';
import { DAYDREAM_MS, DAYDREAM_PITCH_DEG, daydreamLean, daydreamWanted, stepDaydream } from '../../../src/orchard/daydream';

const FRAME = 1 / 60;
const run = (amount: number, wanted: boolean, seconds: number): number => {
  let a = amount;
  for (let f = 0; f < seconds * 60; f++) a = stepDaydream(a, wanted, FRAME);
  return a;
};

describe('daydream', () => {
  it('begins after a minute without input', () => {
    // #then
    expect([daydreamWanted(DAYDREAM_MS - 1, false), daydreamWanted(DAYDREAM_MS, false)]).toEqual([false, true]);
  });

  it('never begins while something else is moving the view', () => {
    // #then
    expect(daydreamWanted(DAYDREAM_MS * 2, true)).toBe(false);
  });

  it('drifts up into the canopy over about six seconds', () => {
    // #then
    expect(run(0, true, 1)).toBeLessThan(0.5);
    expect(run(0, true, 6)).toBeGreaterThan(0.9);
  });

  it('comes back within about half a second of any input', () => {
    // #then
    expect(run(1, false, 0.6)).toBeLessThan(0.06);
  });

  it('looks upward, never past twelve degrees, and not at all when awake', () => {
    // #when
    const pitches = Array.from({ length: 400 }, (_, i) => daydreamLean(1, i * 0.1).pitch);

    // #then
    expect(Math.min(...pitches)).toBeGreaterThan(0);
    expect(Math.max(...pitches)).toBeLessThanOrEqual((DAYDREAM_PITCH_DEG * Math.PI) / 180 + 1e-9);
    expect(daydreamLean(0, 12)).toEqual({ yaw: 0, pitch: 0 });
  });
});

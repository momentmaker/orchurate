import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { nextGap, STAR_GAP_MAX, STAR_GAP_MIN, starFlight, streakAt, STREAK_POINTS } from '../../../src/orchard/shooting-star';

describe('shooting star', () => {
  it('waits 20 to 30 seconds between flights', () => {
    // #given
    const rng = seeded('gap');

    // #when
    const gaps = Array.from({ length: 50 }, () => nextGap(rng));

    // #then
    expect(gaps.every((g) => g >= STAR_GAP_MIN && g <= STAR_GAP_MAX)).toBe(true);
  });

  it('flies above the horizon', () => {
    // #when
    const flight = starFlight(seeded('flight'));

    // #then
    expect([flight.from[1] > 20, flight.to[1] > 10]).toEqual([true, true]);
  });

  it('draws a streak whose tail trails behind its head', () => {
    // #given
    const flight = starFlight(seeded('flight'));
    const from = (k: number, s: Float32Array): number => Math.hypot(s[k] - flight.from[0], s[k + 1] - flight.from[1], s[k + 2] - flight.from[2]);

    // #when
    const mid = streakAt(flight, 0.5);

    // #then
    expect([mid.length, from(0, mid) > from(mid.length - 3, mid)]).toEqual([STREAK_POINTS * 3, true]);
  });
});

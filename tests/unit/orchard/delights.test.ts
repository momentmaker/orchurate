import { describe, expect, it } from 'vitest';
import { allocateSparks, haloAlpha } from '../../../src/orchard/delights';

describe('allocateSparks', () => {
  it('gives each tree its count in walk order until the cap runs out', () => {
    // #then
    expect(allocateSparks([10, 10, 10, 10], 30)).toEqual([10, 10, 10, 0]);
  });

  it('splits the last tree’s share when the cap falls inside it', () => {
    // #then
    expect(allocateSparks([5, 5], 7)).toEqual([5, 2]);
  });

  it('keeps every count under a roomy cap, and handles an empty orchard', () => {
    // #then
    expect([allocateSparks([4, 0, 7], 80), allocateSparks([], 30)]).toEqual([[4, 0, 7], []]);
  });
});

describe('haloAlpha', () => {
  it('is strongest at night and faintest by day', () => {
    // #then
    expect([haloAlpha('night'), haloAlpha('day')]).toEqual([0.32, 0.14]);
  });

  it('sits between day and night at dusk and dawn', () => {
    // #then
    expect([haloAlpha('dusk') > haloAlpha('day'), haloAlpha('dawn') < haloAlpha('night')]).toEqual([true, true]);
  });
});

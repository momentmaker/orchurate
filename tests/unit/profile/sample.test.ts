import { describe, expect, it } from 'vitest';
import { sampleIndices } from '../../../src/profile/sample';

describe('sampleIndices', () => {
  it('is seeded: the same key gives the same sample, another key another', () => {
    // #then
    expect(sampleIndices(2000, 700, 'k', 'a')).toEqual(sampleIndices(2000, 700, 'k', 'a'));
    expect(sampleIndices(2000, 700, 'k', 'a')).not.toEqual(sampleIndices(2000, 700, 'k', 'b'));
  });

  it('draws without replacement, in ascending order', () => {
    // #when
    const s = sampleIndices(2000, 700, 'k');

    // #then
    expect(new Set(s).size).toBe(700);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
    expect(s.every((i) => i >= 0 && i < 2000)).toBe(true);
  });

  it('caps at the total and handles zero', () => {
    // #then
    expect(sampleIndices(5, 700, 'k')).toEqual([0, 1, 2, 3, 4]);
    expect(sampleIndices(0, 700, 'k')).toEqual([]);
    expect(sampleIndices(10, 0, 'k')).toEqual([]);
  });
});

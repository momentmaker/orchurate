import { describe, expect, it } from 'vitest';
import { STROLL_DWELL_MS, strollNext } from '../../../src/ui/stroll';

describe('strollNext', () => {
  it('walks to the next station', () => {
    // #then
    expect(strollNext(0, 5)).toEqual({ station: 1, loop: false });
    expect(strollNext(3, 5)).toEqual({ station: 4, loop: false });
  });

  it('loops from the clearing back to the opening', () => {
    // #then
    expect(strollNext(4, 5)).toEqual({ station: 0, loop: true });
  });
});

describe('STROLL_DWELL_MS', () => {
  it('lingers longest in the clearing', () => {
    // #then
    expect(STROLL_DWELL_MS).toEqual({ opening: 4000, tree: 6000, clearing: 12000 });
  });
});

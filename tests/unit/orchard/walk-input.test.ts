import { describe, expect, it } from 'vitest';
import { walkFrom } from '../../../src/orchard/walk';
import { stepFrom, walkStep } from '../../../src/orchard/walk-input';

const walk = walkFrom([0, 1, 2], 3);

describe('walkStep', () => {
  it('maps the arrow keys, Home and End to walk steps and ignores the rest', () => {
    // #when
    const steps = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'PageDown', 'a'].map(walkStep);

    // #then
    expect(steps).toEqual([1, 1, -1, -1, 'first', 'last', null, null]);
  });
});

describe('stepFrom', () => {
  it('steps one station forward or back from where it starts', () => {
    // #then
    expect([stepFrom(2, 1, walk), stepFrom(2, -1, walk)]).toEqual([3, 1]);
  });

  it('jumps to the opening or the clearing for Home and End', () => {
    // #then
    expect([stepFrom(2, 'first', walk), stepFrom(2, 'last', walk)]).toEqual([0, 4]);
  });

  it('stays inside the walk at either end', () => {
    // #then
    expect([stepFrom(0, -1, walk), stepFrom(4, 1, walk)]).toEqual([0, 4]);
  });
});

import { describe, expect, it } from 'vitest';
import { hitTest } from '../../../src/orchard/picking';

describe('hitTest', () => {
  const candidates = [
    { id: 'far', x: 100, y: 100, r: 50, depth: 30 },
    { id: 'near', x: 120, y: 100, r: 50, depth: 10 },
  ];

  it('picks the nearest tree under the pointer', () => {
    // #then
    expect(hitTest(110, 100, candidates)).toBe('near');
  });

  it('returns null outside every tree', () => {
    // #then
    expect(hitTest(500, 500, candidates)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { hitTest } from '../../../src/orchard/picking';

describe('hitTest', () => {
  const candidates = [
    { id: 'far', x: 100, y: 100, r: 50, depth: 30, behind: false },
    { id: 'near', x: 120, y: 100, r: 50, depth: 10, behind: false },
  ];

  it('picks the nearest tree under the pointer', () => {
    // #then
    expect(hitTest(110, 100, candidates)).toBe('near');
  });

  it('returns null outside every tree', () => {
    // #then
    expect(hitTest(500, 500, candidates)).toBeNull();
  });

  it('never picks a tree behind the camera, even at its projected point', () => {
    // #given
    const behind = [{ id: 'behind', x: 0, y: 0, r: 0, depth: 1, behind: true }];
    const mirrored = [{ id: 'mirrored', x: 110, y: 100, r: 50, depth: 1, behind: true }, ...candidates];

    // #then
    expect(hitTest(0, 0, behind)).toBeNull();
    expect(hitTest(110, 100, mirrored)).toBe('near');
  });
});

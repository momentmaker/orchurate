import { describe, expect, it } from 'vitest';
import { layoutPath, TREE_SPACING, VAULT_GAP } from '../../../src/orchard/layout';

describe('layoutPath', () => {
  it('spaces grove trees evenly with no fence', () => {
    // #when
    const { positions, fenceX } = layoutPath(['grove', 'grove', 'grove']);

    // #then
    expect(positions.map((p) => p.x)).toEqual([0, TREE_SPACING, TREE_SPACING * 2]);
    expect(fenceX).toBeNull();
  });

  it('adds a gap and a fence before the first vault tree', () => {
    // #when
    const { positions, fenceX } = layoutPath(['grove', 'grove', 'vault']);

    // #then
    expect(positions[2].x).toBe(TREE_SPACING * 2 + VAULT_GAP);
    expect(fenceX).toBeGreaterThan(positions[1].x);
    expect(fenceX).toBeLessThan(positions[2].x);
  });

  it('keeps the path gentle', () => {
    for (const p of layoutPath(['grove', 'grove', 'grove', 'grove', 'grove']).positions) {
      expect(Math.abs(p.z)).toBeLessThanOrEqual(2.5);
    }
  });
});

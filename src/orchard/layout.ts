import type { Zone } from '../lib/types';

export const TREE_SPACING = 9;
export const VAULT_GAP = 6;

export interface PathLayout {
  positions: { x: number; z: number }[];
  fenceX: number | null;
}

export function layoutPath(zones: Zone[]): PathLayout {
  const positions: { x: number; z: number }[] = [];
  let fenceX: number | null = null;
  let x = 0;
  zones.forEach((zone, i) => {
    if (i > 0) {
      const previousX = x;
      x += TREE_SPACING;
      if (zone === 'vault' && fenceX === null) {
        x += VAULT_GAP;
        fenceX = (previousX + x) / 2;
      }
    }
    positions.push({ x, z: Math.sin(i * 0.9) * 2.5 });
  });
  return { positions, fenceX };
}

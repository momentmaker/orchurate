import type { OverviewProject } from '../lib/types';
import { PATH_COLOR } from './ground';
import { mixColor } from './seasons';
import type { SpiralLayout } from './spiral';

export const TRAIL_TREE_MIX = 0.5;

export function trailColors(layout: SpiralLayout, projects: OverviewProject[], hues: ReadonlyMap<string, number>): number[] {
  return layout.path.map((p) => {
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    layout.positions.forEach((t, i) => {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    });
    const hue = best < 0 ? undefined : hues.get(projects[best]?.entry.id ?? '');
    return hue === undefined ? PATH_COLOR : mixColor(PATH_COLOR, hue, TRAIL_TREE_MIX);
  });
}

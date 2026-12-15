import { describe, expect, it } from 'vitest';
import { PATH_COLOR } from '../../../src/orchard/ground';
import { mixColor } from '../../../src/orchard/seasons';
import { layoutSpiral } from '../../../src/orchard/spiral';
import { TRAIL_TREE_MIX, trailColors } from '../../../src/orchard/trail-colors';
import { treeHues } from '../../../src/orchard/tree-traits';
import { fixtureProject } from '../../helpers/profile-fixture';

describe('trailColors', () => {
  it('colors each trail point after its nearest tree, half and half with the path', () => {
    // #given
    const projects = ['a', 'b', 'c'].map((id, i) => fixtureProject(id, { firstCommit: { t: 1_700_000_000 + i, m: 'x' } }));
    const layout = layoutSpiral(projects);
    const hues = treeHues(projects);
    const p = layout.path[0];
    const distance = (i: number): number => Math.hypot(layout.positions[i].x - p.x, layout.positions[i].z - p.z);
    const nearest = layout.positions.reduce((best, _t, i) => (distance(i) < distance(best) ? i : best), 0);

    // #when
    const colors = trailColors(layout, projects, hues);

    // #then
    expect([colors.length, colors[0]]).toEqual([layout.path.length, mixColor(PATH_COLOR, hues.get(projects[nearest].entry.id)!, TRAIL_TREE_MIX)]);
  });

  it('keeps the path color when there are no trees', () => {
    // #then
    expect(trailColors({ ...layoutSpiral([]), path: [{ x: 0, z: 0 }] }, [], new Map())).toEqual([PATH_COLOR]);
  });
});

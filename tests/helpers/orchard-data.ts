import { readFileSync } from 'node:fs';
import type { Overview } from '../../src/lib/types';
import { walkOrder } from '../../src/orchard/spiral';
import { walkFrom } from '../../src/orchard/walk';

export const overview = JSON.parse(readFileSync('public/data/overview.json', 'utf8')) as Overview;
const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);

export function stationOf(id: string): number {
  return walk.stationOf[overview.projects.findIndex((p) => p.entry.id === id)];
}

export function treeAt(station: number): string {
  const index = walk.projectAt[station];
  if (index === null || index === undefined) throw new Error(`station ${station} has no tree`);
  return overview.projects[index].entry.id;
}

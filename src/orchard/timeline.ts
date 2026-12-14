import type { OverviewProject } from '../lib/types';
import type { XZ } from './spiral';

export const FRESH_DAYS = 7;
export const TODAY_MARKER = '· today ·';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86_400;
export const MARKER_TEXT = `${MONTHS.join('')}0123456789·${TODAY_MARKER}`;

export interface GroundMarker {
  projectIndex: number;
  label: string;
}

export function monthLabel(t: number): string {
  const d = new Date(t * 1000);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function markersFor(order: number[], projects: OverviewProject[]): GroundMarker[] {
  const markers: GroundMarker[] = [];
  let previous: string | null = null;
  for (const projectIndex of order) {
    const p = projects[projectIndex];
    if (p.entry.zone === 'vault' || p.firstCommit === null) continue;
    const label = monthLabel(p.firstCommit.t);
    if (label !== previous) markers.push({ projectIndex, label: `· ${label} ·` });
    previous = label;
  }
  return markers;
}

export function newestCommit(p: OverviewProject): number | null {
  return p.commits.reduce<number | null>((newest, c) => (newest === null || c.t > newest ? c.t : newest), null);
}

export function lastTended(p: OverviewProject, now: Date): string {
  const t = newestCommit(p);
  if (t === null) return 'germinating';
  const days = Math.max(0, Math.floor((now.getTime() / 1000 - t) / DAY));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return ago(Math.floor(days / 365), 'year');
}

function ago(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

export function isFresh(p: OverviewProject, now: Date): boolean {
  const t = newestCommit(p);
  return t !== null && now.getTime() / 1000 - t <= FRESH_DAYS * DAY;
}

export function markerPositions(label: string, center: XZ, right: XZ, gap: number): XZ[] {
  const chars = Array.from(label);
  const start = -((chars.length - 1) * gap) / 2;
  return chars.map((_, i) => ({ x: center.x + right.x * (start + i * gap), z: center.z + right.z * (start + i * gap) }));
}

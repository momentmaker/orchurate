export type StationKind = 'opening' | 'tree' | 'clearing';

export interface Walk {
  stationCount: number;
  stationOf: number[];
  projectAt: Array<number | null>;
}

export const CLEARING_HASH = 'clearing';

export function walkFrom(order: number[], projectCount: number): Walk {
  const stationOf = Array<number>(projectCount).fill(-1);
  order.forEach((projectIndex, w) => {
    stationOf[projectIndex] = w + 1;
  });
  return { stationCount: order.length + 2, stationOf, projectAt: [null, ...order, null] };
}

export function projectIndexAt(walk: Walk, station: number): number | null {
  return walk.projectAt[station] ?? null;
}

export function nearestStation(t: number, walk: Walk): number {
  if (!Number.isFinite(t)) return 0;
  return Math.min(walk.stationCount - 1, Math.max(0, Math.round(t)));
}

export const STATION_HYSTERESIS = 0.08;

export function settledStation(t: number, previous: number | null, walk: Walk): number {
  const nearest = nearestStation(t, walk);
  if (previous === null) return nearest;
  return Math.abs(t - previous) > 0.5 + STATION_HYSTERESIS ? nearest : previous;
}

export function stationKind(station: number, walk: Walk): StationKind {
  if (station <= 0) return 'opening';
  return station >= walk.stationCount - 1 ? 'clearing' : 'tree';
}

export function hashForStation(station: number, walk: Walk, ids: string[], search = ''): string {
  const kind = stationKind(station, walk);
  const root = `/${search}`;
  if (kind === 'opening') return root;
  if (kind === 'clearing') return `${root}#${CLEARING_HASH}`;
  const projectIndex = walk.projectAt[station];
  return projectIndex === null ? root : `${root}#${encodeURIComponent(ids[projectIndex])}`;
}

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

export function stationForLocation(pathname: string, hash: string, walk: Walk, ids: string[]): number | null {
  const fromHash = decode(hash.replace(/^#/, ''));
  if (fromHash === CLEARING_HASH) return walk.stationCount - 1;
  const pageMatch = /^\/p\/([^/]+)\/?$/.exec(pathname);
  const fromPath = pageMatch ? decode(pageMatch[1]) : null;
  const id = fromHash && ids.includes(fromHash) ? fromHash : fromPath && ids.includes(fromPath) ? fromPath : null;
  if (id === null) return null;
  const station = walk.stationOf[ids.indexOf(id)];
  return station > 0 ? station : null;
}

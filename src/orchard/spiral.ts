import type { FirstCommit, OverviewProject } from '../lib/types';

export interface XZ {
  x: number;
  z: number;
}

export type Station =
  | { kind: 'opening'; anchor: XZ; outward: XZ }
  | { kind: 'tree'; project: number; tree: XZ; outward: XZ }
  | { kind: 'clearing'; center: XZ; radius: number; from: XZ };

export interface SpiralLayout {
  order: number[];
  positions: XZ[];
  outward: XZ[];
  stations: Station[];
  path: XZ[];
  outerRadius: number;
  vaultCenter: XZ | null;
}

export const CLEARING_RADIUS = 14;
export const RING_GAP = 32;
export const TREE_SPACING = 22;
export const TAIL = 18;
export const VAULT_GAP = 26;
export const VAULT_SPACING = 16;
export const PATH_OFFSET = 7;
export const PATH_STEP = 0.6;
const ARC_STEP = 0.05;
const GROWTH = RING_GAP / (2 * Math.PI);

interface ArcTable {
  phi: number[];
  arc: number[];
}

function arcTable(maxArc: number): ArcTable {
  const phi = [0];
  const arc = [0];
  while (arc[arc.length - 1] < maxArc) {
    const p = phi[phi.length - 1];
    const r = CLEARING_RADIUS + GROWTH * (p + ARC_STEP / 2);
    phi.push(p + ARC_STEP);
    arc.push(arc[arc.length - 1] + Math.hypot(r, GROWTH) * ARC_STEP);
  }
  return { phi, arc };
}

function phiAt(table: ArcTable, a: number): number {
  let lo = 0;
  let hi = table.arc.length - 1;
  if (a <= 0) return 0;
  if (a >= table.arc[hi]) return table.phi[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table.arc[mid] < a) lo = mid;
    else hi = mid;
  }
  const f = (a - table.arc[lo]) / (table.arc[hi] - table.arc[lo]);
  return table.phi[lo] + f * ARC_STEP;
}

interface Indexed {
  p: OverviewProject;
  i: number;
}

interface PlantedIndexed extends Indexed {
  p: OverviewProject & { firstCommit: FirstCommit };
}

const isPlantedGrove = (x: Indexed): x is PlantedIndexed => x.p.entry.zone === 'grove' && x.p.firstCommit !== null;

export function walkOrder(projects: OverviewProject[]): number[] {
  const indexed: Indexed[] = projects.map((p, i) => ({ p, i }));
  const vault = indexed.filter(({ p }) => p.entry.zone === 'vault').map(({ i }) => i);
  const planted = indexed
    .filter(isPlantedGrove)
    .sort((a, b) => a.p.firstCommit.t - b.p.firstCommit.t || a.i - b.i)
    .map(({ i }) => i);
  const waiting = indexed.filter(({ p }) => p.entry.zone === 'grove' && p.firstCommit === null).map(({ i }) => i);
  return [...vault, ...planted, ...waiting];
}

export function layoutSpiral(projects: OverviewProject[]): SpiralLayout {
  const order = walkOrder(projects);
  const vaultCount = order.filter((i) => projects[i].entry.zone === 'vault').length;
  const groveCount = order.length - vaultCount;
  const groveArc = TAIL + Math.max(0, groveCount - 1) * TREE_SPACING;
  const outerArc = vaultCount > 0 ? groveArc + VAULT_GAP + (vaultCount - 1) * VAULT_SPACING : groveArc;
  const table = arcTable(outerArc + PATH_OFFSET * 2);
  const phiMax = phiAt(table, outerArc);

  const at = (arc: number): { p: XZ; n: XZ } => {
    const phi = phiAt(table, arc);
    const r = CLEARING_RADIUS + GROWTH * phi;
    const psi = phi - phiMax + Math.PI / 2;
    const n = { x: Math.cos(psi), z: Math.sin(psi) };
    return { p: { x: n.x * r, z: n.z * r }, n };
  };

  const positions: XZ[] = projects.map(() => ({ x: 0, z: 0 }));
  const outward: XZ[] = projects.map(() => ({ x: 0, z: 1 }));
  order.forEach((projectIndex, w) => {
    const arc = w < vaultCount ? outerArc - w * VAULT_SPACING : groveArc - (w - vaultCount) * TREE_SPACING;
    const { p, n } = at(arc);
    positions[projectIndex] = p;
    outward[projectIndex] = n;
  });

  const path: XZ[] = [];
  for (let a = outerArc + PATH_OFFSET; a >= 0; a -= PATH_STEP) {
    const { p, n } = at(a);
    path.push({ x: p.x + n.x * PATH_OFFSET, z: p.z + n.z * PATH_OFFSET });
  }

  const outerRadius = CLEARING_RADIUS + GROWTH * phiMax;
  const first = order[0];
  const last = order[order.length - 1];
  const stations: Station[] = [
    first === undefined
      ? { kind: 'opening', anchor: { x: 0, z: CLEARING_RADIUS }, outward: { x: 0, z: 1 } }
      : { kind: 'opening', anchor: positions[first], outward: outward[first] },
    ...order.map((i): Station => ({ kind: 'tree', project: i, tree: positions[i], outward: outward[i] })),
    { kind: 'clearing', center: { x: 0, z: 0 }, radius: outerRadius, from: last === undefined ? { x: 0, z: 1 } : outward[last] },
  ];

  const vaultTrees = order.slice(0, vaultCount).map((i) => positions[i]);
  const vaultCenter = vaultTrees.length
    ? { x: vaultTrees.reduce((n, p) => n + p.x, 0) / vaultTrees.length, z: vaultTrees.reduce((n, p) => n + p.z, 0) / vaultTrees.length }
    : null;

  return { order, positions, outward, stations, path, outerRadius, vaultCenter };
}

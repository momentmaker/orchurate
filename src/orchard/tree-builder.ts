import { seeded } from '../lib/prng';
import type { TreeNode } from '../lib/types';
import type { V3 } from './camera';

export interface BuiltTree {
  segments: Float32Array;
  segmentFiles: number[][];
  twigs: Map<number, V3>;
  glyphPositions: Float32Array;
  trunkTop: V3;
  height: number;
  radius: number;
  scale: number;
}

const GOLDEN_ANGLE = 2.399963;
const TRUNK = 3;
const CANOPY_SIGMA = 0.6;
export const MAX_HEIGHT = 11;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function basis(d: V3): [V3, V3] {
  const up: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(d, up));
  return [u, cross(d, u)];
}

function gauss(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

function bounds(positions: Float32Array): { height: number; radius: number } {
  let height = 0;
  let radius = 0;
  for (let i = 0; i < positions.length; i += 3) {
    height = Math.max(height, positions[i + 1]);
    radius = Math.max(radius, Math.hypot(positions[i], positions[i + 2]));
  }
  return { height, radius };
}

export function treeScale(totalLines: number): number {
  return Math.min(3, Math.max(0.6, Math.sqrt(totalLines) / 40));
}

export function targetHeight(totalLines: number): number {
  return Math.min(MAX_HEIGHT, 5 + 2.5 * Math.log10(1 + totalLines / 500));
}

function scaleInPlace(values: Float32Array, k: number): void {
  for (let i = 0; i < values.length; i++) values[i] *= k;
}

export function buildTree(tree: TreeNode, glyphFiles: ArrayLike<number>, seedKey: string): BuiltTree {
  const rng = seeded(seedKey, 'shape');
  const scale = treeScale(tree.lines);
  const segments: number[] = [];
  const twigs = new Map<number, V3>();

  const segmentFiles: number[][] = [];
  const grow = (node: TreeNode, origin: V3, dir: V3, length: number): number[] => {
    const end = add(origin, mul(dir, length));
    segments.push(...origin, ...end);
    const slot = segmentFiles.length;
    segmentFiles.push([]);
    const own = node.files ?? [];
    for (const f of own) twigs.set(f, end);
    if (!node.children || node.children.length === 0) {
      segmentFiles[slot] = [...own];
      return segmentFiles[slot];
    }
    const kids = [...node.children].sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name));
    const [u, v] = basis(dir);
    const phase = rng() * Math.PI * 2;
    const below: number[] = [...own];
    kids.forEach((kid, k) => {
      const share = node.lines > 0 ? kid.lines / node.lines : 1 / kids.length;
      const tilt = kids.length === 1 ? 0.15 : 0.45 + rng() * 0.35;
      const azimuth = phase + k * GOLDEN_ANGLE + (rng() - 0.5) * 0.4;
      const sideways = add(mul(u, Math.cos(azimuth)), mul(v, Math.sin(azimuth)));
      const next = norm(add(add(mul(dir, Math.cos(tilt)), mul(sideways, Math.sin(tilt))), [0, 0.35, 0]));
      const kidFiles = grow(kid, end, next, Math.max(length * (0.5 + 0.4 * Math.sqrt(share)), 0.25 * scale));
      for (const f of kidFiles) below.push(f);
    });
    segmentFiles[slot] = below;
    return below;
  };

  const trunkTop: V3 = [0, TRUNK * scale, 0];
  grow(tree, [0, 0, 0], [0, 1, 0], TRUNK * scale);

  const g = seeded(seedKey, 'glyphs');
  const sigma = CANOPY_SIGMA * scale;
  const glyphPositions = new Float32Array(glyphFiles.length * 3);
  for (let i = 0; i < glyphFiles.length; i++) {
    const t = twigs.get(glyphFiles[i]) ?? trunkTop;
    glyphPositions[i * 3] = t[0] + gauss(g) * sigma;
    glyphPositions[i * 3 + 1] = Math.max(0.05, t[1] + gauss(g) * sigma * 0.8);
    glyphPositions[i * 3 + 2] = t[2] + gauss(g) * sigma;
  }

  const raw = bounds(glyphPositions);
  const k = targetHeight(tree.lines) / Math.max(raw.height, trunkTop[1], 1e-6);
  const scaledSegments = Float32Array.from(segments);
  scaleInPlace(scaledSegments, k);
  scaleInPlace(glyphPositions, k);
  for (const [f, t] of twigs) twigs.set(f, mul(t, k));

  return {
    segments: scaledSegments,
    segmentFiles,
    twigs,
    glyphPositions,
    trunkTop: mul(trunkTop, k),
    scale: scale * k,
    ...bounds(glyphPositions),
  };
}

export function buildSeedling(name: string, seedKey: string): { built: BuiltTree; chars: string[] } {
  const rng = seeded(seedKey, 'seedling');
  const letters = Array.from(name.replace(/\s/g, ''));
  const source = letters.length ? letters : ['·'];
  const count = 60;
  const chars = Array.from({ length: count }, (_, i) => source[i % source.length]);
  const stemTop: V3 = [0, 0.9, 0];
  const leaves: V3[] = [[-0.35, 0.95, 0], [0.35, 1.05, 0]];
  const glyphPositions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let p: V3;
    if (i < 20) {
      p = [gauss(rng) * 0.02, (i / 20) * stemTop[1], gauss(rng) * 0.02];
    } else {
      const leaf = leaves[i % 2];
      p = [leaf[0] + gauss(rng) * 0.15, leaf[1] + gauss(rng) * 0.1, leaf[2] + gauss(rng) * 0.15];
    }
    glyphPositions.set(p, i * 3);
  }
  const segments = Float32Array.from([0, 0, 0, ...stemTop, ...stemTop, ...leaves[0], ...stemTop, ...leaves[1]]);
  return {
    built: { segments, segmentFiles: [[], [], []], twigs: new Map(), glyphPositions, trunkTop: stemTop, scale: 0.4, ...bounds(glyphPositions) },
    chars,
  };
}

import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { CommitRecord, GlyphSet, OverviewProject, Zone } from '../lib/types';
import type { AtlasLayout } from './atlas-layout';
import type { V3 } from './camera';
import { createBranchMaterial, createDiscMaterial, createGlyphMaterial, type BreezeUniforms, type SharedUniform } from './materials';
import { PALETTE } from './seasons';
import { buildSeedling, buildTree, type BuiltTree } from './tree-builder';
import { sapColor, treeNear } from './tree-traits';

export interface ViewContext {
  atlas: AtlasLayout;
  texture: THREE.Texture;
  uScale: SharedUniform;
  uSky: SharedUniform;
  uGrow: SharedUniform;
  breeze: BreezeUniforms;
}

export interface TreeViewOptions {
  anomaly?: { glyphIndex: number; char: string } | null;
  files?: string[];
  births?: number[];
  color?: number;
}

export interface TreeView {
  id: string;
  zone: Zone;
  group: THREE.Group;
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  branches: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  built: BuiltTree;
  chars: string[];
  glyphCount: number;
  filesToGlyphs: Map<number, number[]>;
  commits: CommitRecord[];
  detailLoaded: boolean;
  seedling: boolean;
  baseFar: number;
  baseNear: number;
  files: string[];
  glyphFiles: number[];
  births: number[] | undefined;
  language: string | null;
  anomalyPosition: V3 | null;
}

const HIGHLIGHT = 1.4;
const MAX_FRUIT = 12;

function createFruit(releaseCount: number, built: BuiltTree, seedKey: string, ctx: ViewContext): THREE.Points | null {
  const count = Math.min(MAX_FRUIT, releaseCount);
  const glyphs = built.glyphPositions.length / 3;
  if (count === 0 || glyphs === 0) return null;
  const rng = seeded(seedKey, 'fruit');
  const center = new THREE.Vector3(0, built.height * 0.6, 0);
  const candidates = Array.from({ length: Math.min(200, glyphs) }, () => {
    const i = Math.floor(rng() * glyphs);
    return new THREE.Vector3().fromArray(built.glyphPositions, i * 3);
  }).sort((a, b) => b.distanceTo(center) - a.distanceTo(center));
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let k = 0; k < count; k++) {
    const p = candidates[k % candidates.length].clone().sub(center).multiplyScalar(1.08).add(center);
    p.toArray(positions, k * 3);
    sizes[k] = 1.6 - k * 0.06;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return new THREE.Points(geometry, createDiscMaterial({ color: PALETTE.amber, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky, breeze: ctx.breeze }));
}

const ANOMALY_SIZE = 1.3;

function createAnomalyGlyph(position: V3, char: string, ctx: ViewContext): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute([ctx.atlas.indexOf(char)], 1));
  geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute([0], 1));
  geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute([1], 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.gold, near: PALETTE.gold, uScale: ctx.uScale, uSky: ctx.uSky, breeze: ctx.breeze,
  });
  material.uniforms.uSize.value *= ANOMALY_SIZE;
  return new THREE.Points(geometry, material);
}

export function createTreeView(
  project: OverviewProject,
  glyphs: GlyphSet,
  commits: CommitRecord[],
  ctx: ViewContext,
  options: TreeViewOptions = {},
): TreeView {
  const id = project.entry.id;
  const vault = project.entry.zone === 'vault';
  const own = vault ? undefined : options.color;
  const baseFar = own ?? (vault ? PALETTE.vault : PALETTE.grove);
  const baseNear = own !== undefined ? treeNear(own) : vault ? PALETTE.vaultNear : PALETTE.groveNear;

  let built: BuiltTree;
  let chars: string[];
  let files: number[];
  const seedling = !(project.status === 'grown' && project.tree && glyphs.chars.length > 0);
  if (!seedling && project.tree) {
    built = buildTree(project.tree, glyphs.file, id);
    chars = glyphs.chars;
    files = glyphs.file;
  } else {
    const seedling = buildSeedling(project.entry.name, id);
    built = seedling.built;
    chars = seedling.chars;
    files = chars.map(() => -1);
  }

  const n = chars.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(built.glyphPositions, 3));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(Float32Array.from(chars, (c) => ctx.atlas.indexOf(c)), 1));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  geometry.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n), 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: baseFar, near: baseNear, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow, breeze: ctx.breeze,
  });
  const points = new THREE.Points(geometry, material);
  material.uniforms.uBoostColor.value.set(sapColor(baseFar));

  const branchGeometry = new THREE.BufferGeometry();
  branchGeometry.setAttribute('position', new THREE.BufferAttribute(built.segments, 3));
  branchGeometry.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(built.segments.length / 3), 1));
  const branches = new THREE.LineSegments(branchGeometry, createBranchMaterial({ color: baseFar, uGrow: ctx.uGrow, breeze: ctx.breeze }));

  const group = new THREE.Group();
  group.add(branches, points);
  const fruit = createFruit(project.releases.length, built, id, ctx);
  if (fruit) group.add(fruit);

  let anomalyPosition: V3 | null = null;
  if (!seedling && options.anomaly && options.anomaly.glyphIndex < n) {
    const i = options.anomaly.glyphIndex;
    (geometry.attributes.aAlpha.array as Float32Array)[i] = 0;
    anomalyPosition = [built.glyphPositions[i * 3], built.glyphPositions[i * 3 + 1], built.glyphPositions[i * 3 + 2]];
    group.add(createAnomalyGlyph(anomalyPosition, options.anomaly.char, ctx));
  }

  const filesToGlyphs = new Map<number, number[]>();
  files.forEach((f, i) => {
    if (f < 0) return;
    const list = filesToGlyphs.get(f);
    if (list) list.push(i);
    else filesToGlyphs.set(f, [i]);
  });

  return {
    id, zone: project.entry.zone, group, points, branches, built, chars, glyphCount: n, filesToGlyphs, commits,
    detailLoaded: false, seedling, baseFar, baseNear,
    files: options.files ?? [], glyphFiles: Array.from(files), births: options.births,
    language: project.languages[0] ?? null, anomalyPosition,
  };
}

export function setHighlight(view: TreeView, on: boolean): void {
  view.points.material.uniforms.uHighlight.value = on ? HIGHLIGHT : 1;
  view.branches.material.uniforms.uOpacity.value = on ? 0.4 : 0.22;
}

export function disposeTreeView(view: TreeView): void {
  view.group.traverse((object) => {
    const mesh = object as THREE.Points | THREE.LineSegments;
    mesh.geometry?.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}

export function setBirths(view: TreeView, glyphDays: Float32Array, segmentDays: Float32Array): void {
  (view.points.geometry.attributes.aBirth as THREE.BufferAttribute).copyArray(glyphDays).needsUpdate = true;
  (view.branches.geometry.attributes.aBirth as THREE.BufferAttribute).copyArray(segmentDays).needsUpdate = true;
}

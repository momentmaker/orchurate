import type { V3 } from '../orchard/camera';
import { glyphVisible } from '../orchard/sap';
import { buildSeedling, buildTree } from '../orchard/tree-builder';
import type { OverviewProject } from '../lib/types';
import { sampleIndices } from './sample';
import { escapeXml, round } from './svg';

export interface Glyph {
  char: string;
  x: number;
  y: number;
  z: number;
}

export interface TreeArt {
  glyphs: Glyph[];
  height: number;
  radius: number;
  trunkTop: V3;
  twigs: V3[];
  seedling: boolean;
  anomaly: Glyph | null;
}

export interface Placement {
  x: number;
  baseY: number;
  scale: number;
  color: string;
  fontSize: number;
  delay: number;
}

export const GLYPH_WORLD = 0.32;
export const GUST_SECONDS = 12;
export const BAND_SKEW_DEG = [0.4, 1.0, 1.8] as const;
export const ANOMALY_COLOR = '#f2c14e';
const OPACITY = [0.45, 0.63, 0.82, 1] as const;

export const BREEZE_CSS =
  BAND_SKEW_DEG.map(
    (deg, b) =>
      `.b${b}{animation:sway${b} ${GUST_SECONDS}s ease-in-out infinite}` +
      `@keyframes sway${b}{0%,30%,100%{transform:skewX(0deg)}45%{transform:skewX(${-deg}deg)}60%{transform:skewX(${deg / 2}deg)}75%{transform:skewX(${-deg / 4}deg)}}`,
  ).join('') + `.anomaly{animation:glow 4s ease-in-out infinite}@keyframes glow{50%{opacity:.45}}`;

function glyphAt(chars: string[], positions: Float32Array, i: number): Glyph {
  return { char: chars[i], x: positions[i * 3], y: positions[i * 3 + 1], z: positions[i * 3 + 2] };
}

export function treeArt(project: OverviewProject, glyphCount: number, anomalyIndex: number | null, ...key: string[]): TreeArt {
  const id = project.entry.id;
  const { glyphs } = project;
  if (project.status !== 'grown' || !project.tree || glyphs.chars.length === 0) {
    const { built, chars } = buildSeedling(project.entry.name, id);
    return {
      glyphs: chars.map((_, i) => glyphAt(chars, built.glyphPositions, i)),
      height: built.height,
      radius: built.radius,
      trunkTop: built.trunkTop,
      twigs: [built.trunkTop],
      seedling: true,
      anomaly: null,
    };
  }
  const built = buildTree(project.tree, glyphs.file, id);
  const inRange = anomalyIndex !== null && anomalyIndex >= 0 && anomalyIndex < glyphs.chars.length;
  const picked = sampleIndices(glyphs.chars.length, glyphCount, ...key, id).filter(
    (i) => glyphVisible(glyphs.chars[i]) && !(inRange && i === anomalyIndex),
  );
  return {
    glyphs: picked.map((i) => glyphAt(glyphs.chars, built.glyphPositions, i)),
    height: built.height,
    radius: built.radius,
    trunkTop: built.trunkTop,
    twigs: [...built.twigs.values()],
    seedling: false,
    anomaly: inRange ? glyphAt(glyphs.chars, built.glyphPositions, anomalyIndex) : null,
  };
}

export function toScreen(at: Placement, p: { x: number; y: number }): { x: number; y: number } {
  return { x: at.x + p.x * at.scale, y: at.baseY - p.y * at.scale };
}

function bandOf(art: TreeArt, g: Glyph): number {
  return Math.min(2, Math.max(0, Math.floor((3 * g.y) / Math.max(art.height, 1e-6))));
}

function textAt(at: Placement, g: Glyph, attrs = ''): string {
  const s = toScreen(at, g);
  return `<text${attrs} x="${round(s.x)}" y="${round(s.y)}">${escapeXml(g.char)}</text>`;
}

export function treeSvg(art: TreeArt, at: Placement, anomalyChar: string | null = null): string {
  const bands: string[][][] = [0, 1, 2].map(() => OPACITY.map(() => []));
  for (const g of art.glyphs) {
    const depth = art.radius > 0 ? (g.z + art.radius) / (2 * art.radius) : 1;
    const o = Math.min(3, Math.max(0, Math.floor(depth * 4)));
    bands[bandOf(art, g)][o].push(textAt(at, g));
  }
  if (art.anomaly && anomalyChar !== null) {
    bands[bandOf(art, art.anomaly)][3].push(textAt(at, { ...art.anomaly, char: anomalyChar }, ` class="anomaly" fill="${ANOMALY_COLOR}"`));
  }
  const style = `transform-origin:${round(at.x)}px ${round(at.baseY)}px;animation-delay:${round(at.delay)}s`;
  const body = bands
    .map(
      (layers, b) =>
        `<g class="b${b}" style="${style}">${layers.map((t, o) => (t.length ? `<g opacity="${OPACITY[o]}">${t.join('')}</g>` : '')).join('')}</g>`,
    )
    .join('');
  return `<g fill="${at.color}" font-size="${round(at.fontSize)}" text-anchor="middle">${body}</g>`;
}

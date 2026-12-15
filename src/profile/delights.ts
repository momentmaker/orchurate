import { mixColor, PALETTE } from '../orchard/seasons';
import { hex, round, type Mode } from './svg';
import { toScreen, type Placement, type TreeArt } from './tree-art';

export const HALO_NIGHT = 0.32;
export const HALO_DAY = 0.14;
export const GROW_SECONDS = 1.4;
export const GROW_FIRST = 0.25;
export const GROW_STEP = 0.35;
export const SPARK_RADIUS = 1.8;
export const SPARK_RISE = 70;
export const SPARK_WHITE = 0.45;
export const BLOSSOMS = 14;
const STAR_COLOR = '#fff8dc';

export const DELIGHTS_CSS = [
  `.grow{animation:grow ${GROW_SECONDS}s cubic-bezier(.2,.8,.3,1) both}`,
  '@keyframes grow{from{transform:scale(.02,0);opacity:0}to{transform:none;opacity:1}}',
  '.halo{animation:halo 7s ease-in-out infinite alternate}@keyframes halo{from{opacity:.75}to{opacity:1}}',
  `.spark{animation:spark var(--d) ease-out var(--w) infinite both}@keyframes spark{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-${SPARK_RISE}px);opacity:0}}`,
  '.star{animation:star 16s linear 5s infinite both}',
  '@keyframes star{0%{transform:translate(0,0);opacity:0}2%{opacity:1}9%{transform:translate(-520px,150px);opacity:0}100%{transform:translate(-520px,150px);opacity:0}}',
].join('');

export function haloSvg(key: string, art: TreeArt, at: Placement, mode: Mode): string {
  const cy = at.baseY - art.height * at.scale * 0.62;
  const rx = 1.25 * Math.max(art.radius, 1.5) * at.scale;
  const ry = 0.5 * art.height * at.scale;
  const peak = mode === 'night' ? HALO_NIGHT : HALO_DAY;
  return (
    `<defs><radialGradient id="halo-${key}"><stop offset="0" stop-color="${at.color}" stop-opacity="${peak}"/>` +
    `<stop offset="1" stop-color="${at.color}" stop-opacity="0"/></radialGradient></defs>` +
    `<ellipse class="halo" cx="${round(at.x)}" cy="${round(cy)}" rx="${round(rx)}" ry="${round(ry)}" fill="url(#halo-${key})"/>`
  );
}

export function growWrap(body: string, at: Placement, index: number): string {
  const delay = (GROW_FIRST + GROW_STEP * index).toFixed(2);
  return `<g class="grow" style="transform-origin:${round(at.x)}px ${round(at.baseY)}px;animation-delay:${delay}s">${body}</g>`;
}

function canopyPoint(art: TreeArt, at: Placement, rng: () => number): { x: number; y: number } {
  const g = art.glyphs[Math.floor(rng() * art.glyphs.length)];
  return toScreen(at, { x: g.x, y: g.y });
}

export function sparksSvg(art: TreeArt, at: Placement, count: number, color: number, rng: () => number): string {
  if (count <= 0 || art.glyphs.length === 0) return '';
  const fill = hex(mixColor(color, 0xffffff, SPARK_WHITE));
  return Array.from({ length: count }, () => {
    const s = canopyPoint(art, at, rng);
    const d = (4 + rng() * 4).toFixed(1);
    const w = (2 + rng() * 6).toFixed(1);
    return `<circle class="spark" style="--d:${d}s;--w:${w}s" cx="${round(s.x)}" cy="${round(s.y)}" r="${SPARK_RADIUS}" fill="${fill}"/>`;
  }).join('');
}

export function shootingStarSvg(width: number): string {
  const x = width - 270;
  return (
    `<defs><linearGradient id="star-trail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${STAR_COLOR}"/>` +
    `<stop offset="1" stop-color="${STAR_COLOR}" stop-opacity="0"/></linearGradient></defs>` +
    `<g class="star" opacity="0"><line x1="${x}" y1="40" x2="${x + 50}" y2="26" stroke="url(#star-trail)" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="${x}" cy="40" r="1.8" fill="${STAR_COLOR}"/></g>`
  );
}

export function blossomsSvg(art: TreeArt, at: Placement, rng: () => number): string {
  if (art.glyphs.length === 0) return '';
  return Array.from({ length: BLOSSOMS }, () => {
    const s = canopyPoint(art, at, rng);
    return `<text x="${round(s.x)}" y="${round(s.y)}" fill="${hex(PALETTE.gold)}" font-size="9" text-anchor="middle">✿</text>`;
  }).join('');
}

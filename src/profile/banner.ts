import { seeded } from '../lib/prng';
import { PATH_COLOR } from '../orchard/ground';
import { PALETTE, SKY, seasonFor } from '../orchard/seasons';
import { walkOrder } from '../orchard/spiral';
import { isBirthday, releasedWithin, sparkCount, treeHues } from '../orchard/tree-traits';
import { weatherFor } from '../orchard/weather';
import { blossomsSvg, DELIGHTS_CSS, growWrap, haloSvg, shootingStarSvg, sparksSvg } from './delights';
import { commitsOf, type ProfileInput } from './input';
import { moonSvg, skyDefs, skyRect, treeTint, weatherSvg, WEATHER_CSS } from './sky';
import { dateKey, hex, phaseFor, svgDocument, type Mode } from './svg';
import { BREEZE_CSS, GLYPH_WORLD, treeArt, treeSvg, type TreeArt } from './tree-art';

export const BANNER_W = 1280;
export const BANNER_H = 400;
export const GROUND_Y = 350;
export const BANNER_GLYPHS = 700;
export const BANNER_GLYPH_TOTAL = 5600;
export const BANNER_BRANCH_TOTAL = 2400;
export const BANNER_MARGIN = 40;
const GAP = 24;
const TALLEST = 0.7 * BANNER_H;
const GUST_TRAVEL_SECONDS = 3;
const PATH_STEP = 14;

export interface BannerTree {
  id: string;
  x: number;
  scale: number;
  art: TreeArt;
}

export function bannerLayout(input: ProfileInput): BannerTree[] {
  const { projects, anomaly } = input.overview;
  const key = dateKey(input.date);
  const order = walkOrder(projects);
  const glyphs = Math.min(BANNER_GLYPHS, Math.floor(BANNER_GLYPH_TOTAL / Math.max(1, order.length)));
  const trees = order.map((i) => {
    const p = projects[i];
    const index = anomaly?.projectId === p.entry.id ? anomaly.glyphIndex : null;
    return { id: p.entry.id, art: treeArt(p, glyphs, index, key, 'banner') };
  });
  if (trees.length === 0) return [];
  const widths = trees.map((t) => 2 * Math.max(t.art.radius, 0.5));
  const span = widths.reduce((n, w) => n + w, 0);
  const room = BANNER_W - 2 * BANNER_MARGIN - GAP * (trees.length - 1);
  const maxHeight = Math.max(1, ...trees.map((t) => t.art.height));
  const scale = Math.min(TALLEST / maxHeight, room / span);
  let cursor = (BANNER_W - (span * scale + GAP * (trees.length - 1))) / 2;
  return trees.map((t, i) => {
    const x = cursor + (widths[i] * scale) / 2;
    cursor += widths[i] * scale + GAP;
    return { id: t.id, x, scale, art: t.art };
  });
}

function pathDots(): string {
  const dots: string[] = [];
  for (let x = BANNER_MARGIN; x <= BANNER_W - BANNER_MARGIN; x += PATH_STEP) dots.push(`<text x="${x}" y="${GROUND_Y + 10}">·</text>`);
  return `<g fill="${hex(PATH_COLOR)}" opacity="0.6" font-size="12" text-anchor="middle">${dots.join('')}</g>`;
}

export function bannerSvg(input: ProfileInput, mode: Mode): string {
  const { overview, date } = input;
  const season = seasonFor(date);
  const phase = phaseFor(mode);
  const byId = new Map(overview.projects.map((p) => [p.entry.id, p]));
  const layout = bannerLayout(input);
  const maxBranches = Math.floor(BANNER_BRANCH_TOTAL / Math.max(1, layout.length));
  const hues = treeHues(overview.projects);
  const key = dateKey(date);
  const trees = layout
    .map((t, n) => {
      const p = byId.get(t.id)!;
      const birthday = isBirthday(p, date);
      const tint = treeTint(hues.get(t.id) ?? PALETTE.grove, season, birthday);
      const at = {
        x: t.x,
        baseY: GROUND_Y,
        scale: t.scale,
        color: hex(tint),
        fontSize: Math.max(5, GLYPH_WORLD * t.scale),
        delay: (t.x / BANNER_W) * GUST_TRAVEL_SECONDS,
        maxBranches,
      };
      const tree = treeSvg(t.art, at, overview.anomaly?.projectId === t.id ? overview.anomaly.char : null);
      const bloom = birthday ? blossomsSvg(t.art, at, seeded(key, t.id, 'bloom')) : '';
      const sparks = sparksSvg(t.art, at, sparkCount(commitsOf(input, p), date), birthday ? PALETTE.gold : tint, seeded(key, t.id, 'spark'));
      return growWrap(haloSvg(String(n), t.art, at, mode) + tree + bloom + sparks, at, n);
    })
    .join('');
  const weather = weatherSvg(weatherFor(season, phase), seeded(dateKey(date), mode, 'weather'), BANNER_W, GROUND_Y);
  const body = [
    skyDefs(mode),
    skyRect(BANNER_W, BANNER_H),
    mode === 'night' ? moonSvg(date, BANNER_W - 90, 70, 22) : '',
    releasedWithin(overview.projects, date) ? shootingStarSvg(BANNER_W) : '',
    `<line x1="0" y1="${GROUND_Y}" x2="${BANNER_W}" y2="${GROUND_Y}" stroke="${hex(PALETTE.ground)}" stroke-opacity="0.5"/>`,
    pathDots(),
    `<g opacity="${SKY[phase].brightness}">${trees}</g>`,
    weather,
    `<text x="${BANNER_MARGIN}" y="${BANNER_H - 16}" fill="#cfe9ff" opacity="0.8" font-size="14" letter-spacing="4">orchurate</text>`,
  ].join('');
  return svgDocument({
    width: BANNER_W,
    height: BANNER_H,
    title: `The orchurate orchard on a ${season} ${mode}`,
    css: BREEZE_CSS + WEATHER_CSS + DELIGHTS_CSS,
    body,
  });
}

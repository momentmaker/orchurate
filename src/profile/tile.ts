import type { OverviewProject } from '../lib/types';
import { seeded } from '../lib/prng';
import { PALETTE, SKY, seasonFor } from '../orchard/seasons';
import { MAX_HEIGHT } from '../orchard/tree-builder';
import { ageOn, isBirthday, sparkCount, treeHues } from '../orchard/tree-traits';
import { blossomsSvg, DELIGHTS_CSS, haloSvg, sparksSvg } from './delights';
import { fruitFor, hasSap } from './fruit';
import { commitsOf, type ProfileInput } from './input';
import { skyDefs, skyRect, treeTint } from './sky';
import { cut, dateKey, escapeXml, hex, phaseFor, round, svgDocument, type Mode } from './svg';
import { BREEZE_CSS, GLYPH_WORLD, toScreen, treeArt, treeSvg, type Placement } from './tree-art';

export const TILE_W = 400;
export const TILE_H = 300;
export const TILE_GLYPHS = 900;
export const TAGLINE_MAX = 48;
const BASE_Y = 220;
const TREE_HEIGHT_PX = 190;
const TREE_WIDTH_PX = 360;
const CENTER = TILE_W / 2;
const AMBER = hex(PALETTE.amber);
const SAP_CSS = '.sap{animation:sap 4s linear infinite}@keyframes sap{from{stroke-dashoffset:8}to{stroke-dashoffset:-100}}';

export function tileSvg(input: ProfileInput, project: OverviewProject, mode: Mode): string {
  const key = dateKey(input.date);
  const id = project.entry.id;
  const season = seasonFor(input.date);
  const art = treeArt(project, TILE_GLYPHS, null, key, 'tile');
  const scale = Math.min(TREE_HEIGHT_PX / MAX_HEIGHT, TREE_WIDTH_PX / (2 * Math.max(art.radius, 0.5)));
  const birthday = isBirthday(project, input.date);
  const tint = treeTint(treeHues(input.overview.projects).get(id) ?? PALETTE.grove, season, birthday);
  const at: Placement = { x: CENTER, baseY: BASE_Y, scale, color: hex(tint), fontSize: Math.max(5, GLYPH_WORLD * scale), delay: 0 };
  const commits = commitsOf(input, project);
  const sap = !art.seedling && hasSap(commits, input.date);
  const fruit = art.seedling ? null : fruitFor(commits, input.date);

  const footLine = (): string => {
    if (birthday) return `<text x="${CENTER}" y="286" fill="${hex(PALETTE.gold)}" font-size="10">turns ${ageOn(project, input.date)} today</text>`;
    if (art.seedling) return `<text x="${CENTER}" y="286" fill="#9fc3d9" font-size="10">seedling</text>`;
    if (fruit) return `<text x="${CENTER}" y="286" font-size="10"><tspan fill="${AMBER}">● </tspan><tspan fill="#cfe2ee">${escapeXml(fruit.message)}</tspan></text>`;
    return '';
  };

  const parts = [
    skyDefs(mode),
    skyRect(TILE_W, TILE_H),
    `<line x1="40" y1="${BASE_Y}" x2="${TILE_W - 40}" y2="${BASE_Y}" stroke="${hex(PALETTE.ground)}" stroke-opacity="0.5"/>`,
    haloSvg('t', art, at, mode),
    `<g opacity="${SKY[phaseFor(mode)].brightness}">${treeSvg(art, at)}</g>`,
    birthday ? blossomsSvg(art, at, seeded(key, id, 'bloom')) : '',
    sparksSvg(art, at, sparkCount(commits, input.date), birthday ? PALETTE.gold : tint, seeded(key, id, 'spark')),
  ];
  if (sap) {
    const top = toScreen(at, { x: art.trunkTop[0], y: art.trunkTop[1] });
    parts.push(
      `<line class="sap" x1="${CENTER}" y1="${BASE_Y}" x2="${round(top.x)}" y2="${round(top.y)}" stroke="${AMBER}" stroke-width="2" stroke-linecap="round" pathLength="100" stroke-dasharray="8 100"/>`,
    );
  }
  if (fruit && art.twigs.length > 0) {
    const rng = seeded(key, id, 'fruit');
    const twig = art.twigs[Math.floor(rng() * art.twigs.length)];
    const s = toScreen(at, { x: twig[0], y: twig[1] });
    parts.push(`<text class="fruit" x="${round(s.x)}" y="${round(s.y)}" fill="${AMBER}" font-size="12" text-anchor="middle">●</text>`);
  }
  parts.push(
    `<g text-anchor="middle">`,
    `<text x="${CENTER}" y="244" fill="${hex(tint)}" font-size="15">${escapeXml(project.entry.name)}</text>`,
    `<text x="${CENTER}" y="264" fill="#9fc3d9" font-size="11">${escapeXml(cut(project.entry.tagline, TAGLINE_MAX))}</text>`,
    footLine(),
    `</g>`,
  );
  return svgDocument({
    width: TILE_W,
    height: TILE_H,
    title: `${project.entry.name}: ${project.entry.tagline}`,
    css: BREEZE_CSS + SAP_CSS + DELIGHTS_CSS,
    body: parts.join(''),
  });
}

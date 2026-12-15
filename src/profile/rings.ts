import type { OverviewProject } from '../lib/types';
import { PALETTE } from '../orchard/seasons';
import type { ProfileInput } from './input';
import { skyDefs, skyRect } from './sky';
import { hex, round, svgDocument, type Mode } from './svg';

export const RINGS_SIZE = 300;
export const RING_MAX_R = 115;
const CX = 150;
const CY = 135;
const INNER = 10;
const GAP = 2;
const GROW_CSS = '.grow{animation:grow 6s ease-out 1 both}@keyframes grow{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}';

export interface Ring {
  year: number;
  count: number;
  r: number;
  width: number;
}

export function yearTotals(projects: OverviewProject[]): Map<number, number> {
  const sums = new Map<number, number>();
  for (const p of projects) {
    for (const [year, n] of Object.entries(p.totals.years ?? {})) sums.set(Number(year), (sums.get(Number(year)) ?? 0) + n);
  }
  return new Map([...sums].sort((a, b) => a[0] - b[0]));
}

export function ringLayout(totals: Map<number, number>): Ring[] {
  const years = [...totals.keys()].sort((a, b) => a - b);
  if (years.length === 0) return [];
  const max = Math.max(1, ...totals.values());
  const widths = years.map((y) => 2 + (10 * (totals.get(y) ?? 0)) / max);
  const needed = widths.reduce((n, w) => n + w + GAP, 0) - GAP;
  const k = (RING_MAX_R - INNER) / needed;
  let edge = INNER;
  return years.map((year, i) => {
    const width = widths[i] * k;
    const ring = { year, count: totals.get(year) ?? 0, r: edge + width / 2, width };
    edge += width + GAP * k;
    return ring;
  });
}

export function ringsSvg(input: ProfileInput, mode: Mode): string {
  const totals = yearTotals(input.overview.projects);
  const rings = ringLayout(totals);
  const current = input.date.getUTCFullYear();
  const commits = [...totals.values()].reduce((n, c) => n + c, 0);
  const colors = [hex(PALETTE.grove), hex(PALETTE.groveNear)];
  const circles = rings
    .map((ring, i) => {
      const circle = (attrs: string, opacity: number): string =>
        `<circle${attrs} cx="${CX}" cy="${CY}" r="${round(ring.r)}" fill="none" stroke="${colors[i % 2]}" stroke-opacity="${opacity}" stroke-width="${round(ring.width)}"/>`;
      return ring.year === current
        ? circle('', 0.25) + circle(' class="grow" pathLength="100" stroke-dasharray="100"', 0.85)
        : circle('', 0.85);
    })
    .join('');
  const caption = `${commits.toLocaleString('en-US')} ${commits === 1 ? 'commit' : 'commits'} · ${rings.length} ${rings.length === 1 ? 'year' : 'years'}`;
  return svgDocument({
    width: RINGS_SIZE,
    height: RINGS_SIZE,
    title: `Growth rings: ${caption}`,
    css: GROW_CSS,
    body: `${skyDefs(mode)}${skyRect(RINGS_SIZE, RINGS_SIZE)}<g transform="rotate(-90 ${CX} ${CY})">${circles}</g><text x="${CX}" y="280" fill="#cfe9ff" font-size="12" text-anchor="middle">${caption}</text>`,
  });
}

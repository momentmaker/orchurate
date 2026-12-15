import type { OverviewProject } from '../lib/types';
import { SITE_URL } from '../lib/seo';
import { walkOrder } from '../orchard/spiral';
import type { ProfileInput } from './input';
import { escapeXml } from './svg';
import { weekLine } from './week';

export const PROFILE_URL = `${SITE_URL}/profile/`;

function tileCell(p: OverviewProject): string {
  const id = encodeURIComponent(p.entry.id);
  const alt = escapeXml(`${p.entry.name}: ${p.entry.tagline}`);
  return (
    `<td><a href="${SITE_URL}/p/${id}/"><picture>` +
    `<source media="(prefers-color-scheme: dark)" srcset="${PROFILE_URL}tree-${id}-night.svg">` +
    `<img alt="${alt}" src="${PROFILE_URL}tree-${id}-day.svg" width="400">` +
    `</picture></a></td>`
  );
}

export function blockMarkdown(input: ProfileInput): string {
  const { projects } = input.overview;
  const cells = walkOrder(projects).map((i) => tileCell(projects[i]));
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(`<tr>${cells.slice(i, i + 2).join('')}</tr>`);
  return [weekLine(input), '', '<table>', ...rows, '</table>', ''].join('\n');
}

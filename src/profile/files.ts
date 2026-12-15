import { bannerSvg } from './banner';
import { blockMarkdown } from './block';
import type { ProfileInput } from './input';
import { ringsSvg } from './rings';
import { MODES } from './svg';
import { tileSvg } from './tile';

export function profileFiles(input: ProfileInput): { name: string; body: string }[] {
  const files: { name: string; body: string }[] = [];
  for (const mode of MODES) {
    files.push({ name: `banner-${mode}.svg`, body: bannerSvg(input, mode) });
    files.push({ name: `rings-${mode}.svg`, body: ringsSvg(input, mode) });
    for (const p of input.overview.projects) files.push({ name: `tree-${p.entry.id}-${mode}.svg`, body: tileSvg(input, p, mode) });
  }
  files.push({ name: 'block.md', body: blockMarkdown(input) });
  return files;
}

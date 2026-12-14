import { seeded } from '../src/lib/prng';
import type { GlyphSet } from '../src/lib/types';

export const DETAIL_MIN = 1500;
export const DETAIL_MAX = 12000;
export const OVERVIEW_MAX = 2000;
const ATTEMPTS_PER_GLYPH = 8;

export interface SourceFile {
  path: string;
  lines: number;
  content: string;
}

export function detailSampleSize(totalLines: number): number {
  return Math.min(DETAIL_MAX, Math.max(DETAIL_MIN, Math.round(120 * Math.sqrt(totalLines))));
}

export function allocate(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const parts = exact.map(Math.floor);
  let remaining = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (remaining <= 0) break;
    parts[i] += 1;
    remaining -= 1;
  }
  return parts;
}

function shuffleTogether(glyphs: GlyphSet, rng: () => number): void {
  for (let i = glyphs.chars.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [glyphs.chars[i], glyphs.chars[j]] = [glyphs.chars[j], glyphs.chars[i]];
    [glyphs.file[i], glyphs.file[j]] = [glyphs.file[j], glyphs.file[i]];
    [glyphs.line[i], glyphs.line[j]] = [glyphs.line[j], glyphs.line[i]];
  }
}

export function sampleGlyphs(files: SourceFile[], total: number, seedKey: string): GlyphSet {
  const glyphs: GlyphSet = { chars: [], file: [], line: [] };
  const counts = allocate(files.map((f) => f.lines), total);

  files.forEach((file, fileIndex) => {
    const rng = seeded(seedKey, file.path);
    const lines = file.content.split('\n').map((l) => Array.from(l));
    for (let k = 0; k < counts[fileIndex]; k++) {
      for (let attempt = 0; attempt < ATTEMPTS_PER_GLYPH; attempt++) {
        const lineIndex = Math.floor(rng() * lines.length);
        const chars = lines[lineIndex];
        if (chars.length === 0) continue;
        const c = chars[Math.floor(rng() * chars.length)];
        if (/\s/.test(c)) continue;
        glyphs.chars.push(c);
        glyphs.file.push(fileIndex);
        glyphs.line.push(lineIndex + 1);
        break;
      }
    }
  });

  shuffleTogether(glyphs, seeded(seedKey, 'shuffle'));
  return glyphs;
}

export function overviewSubset(glyphs: GlyphSet, max: number = OVERVIEW_MAX): GlyphSet {
  return {
    chars: glyphs.chars.slice(0, max),
    file: glyphs.file.slice(0, max),
    line: glyphs.line.slice(0, max),
  };
}

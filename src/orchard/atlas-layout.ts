export const FALLBACK_GLYPH = '·';

const RENDERABLE: Array<[number, number]> = [
  [0x21, 0x7e],
  [0xa1, 0x17f],
  [0x2010, 0x205e],
  [0x2190, 0x21ff],
  [0x2500, 0x259f],
];

export function isRenderable(c: string): boolean {
  const points = Array.from(c);
  if (points.length !== 1) return false;
  const cp = points[0].codePointAt(0) ?? 0;
  return RENDERABLE.some(([lo, hi]) => cp >= lo && cp <= hi);
}

export interface AtlasLayout {
  chars: string[];
  cols: number;
  rows: number;
  indexOf(c: string): number;
}

export function layoutAtlas(charset: string[]): AtlasLayout {
  const unique = [...new Set(charset)].filter((c) => c !== FALLBACK_GLYPH && isRenderable(c)).sort();
  const chars = [FALLBACK_GLYPH, ...unique];
  const cols = Math.ceil(Math.sqrt(chars.length));
  const rows = Math.ceil(chars.length / cols);
  const index = new Map(chars.map((c, i) => [c, i] as const));
  return { chars, cols, rows, indexOf: (c) => index.get(c) ?? 0 };
}

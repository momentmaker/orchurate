import { describe, expect, it } from 'vitest';
import { allocate, detailSampleSize, overviewSubset, sampleGlyphs, type SourceFile } from '../../../harvest/sample';

const files: SourceFile[] = [
  { path: 'a.ts', lines: 3, content: 'const a = 1;\nlet b = 2;\nexport { a, b };\n' },
  { path: 'b.rs', lines: 1, content: 'fn main() { println!("hi"); }\n' },
  { path: 'c.md', lines: 2, content: '# 你好 🌱 world\n\nend\n' },
];

describe('detailSampleSize', () => {
  it('clamps to [1500, 12000] around 120·√lines', () => {
    // #then
    expect(detailSampleSize(0)).toBe(1500);
    expect(detailSampleSize(100)).toBe(1500);
    expect(detailSampleSize(2500)).toBe(6000);
    expect(detailSampleSize(1_000_000)).toBe(12000);
  });
});

describe('allocate', () => {
  it('sums to the total and follows the weights', () => {
    // #then
    expect(allocate([1, 3], 100)).toEqual([25, 75]);
    expect(allocate([1, 1, 1], 10).reduce((a, b) => a + b, 0)).toBe(10);
  });

  it('handles all-zero weights', () => {
    // #then
    expect(allocate([0, 0], 5)).toEqual([0, 0]);
  });
});

describe('sampleGlyphs', () => {
  const glyphs = sampleGlyphs(files, 300, 'o/demo');

  it('is deterministic for the same seed', () => {
    // #then
    expect(sampleGlyphs(files, 300, 'o/demo')).toEqual(glyphs);
  });

  it('keeps the three arrays parallel', () => {
    // #then
    expect(glyphs.file).toHaveLength(glyphs.chars.length);
    expect(glyphs.line).toHaveLength(glyphs.chars.length);
  });

  it('never samples whitespace', () => {
    // #then
    expect(glyphs.chars.some((c) => /\s/.test(c))).toBe(false);
  });

  it('records a real character from the recorded line', () => {
    glyphs.chars.forEach((c, i) => {
      // #given
      const lineText = files[glyphs.file[i]].content.split('\n')[glyphs.line[i] - 1];

      // #then
      expect(Array.from(lineText)).toContain(c);
    });
  });

  it('never splits astral characters', () => {
    // #given
    const fromMd = glyphs.chars.filter((_, i) => glyphs.file[i] === 2);

    // #then
    for (const c of fromMd) expect(Array.from(c)).toHaveLength(1);
    expect(fromMd.every((c) => !/[\uD800-\uDFFF]/.test(c) || c === '🌱')).toBe(true);
  });

  it('spreads files through the order so prefixes are mixed', () => {
    // #then
    expect(new Set(glyphs.file.slice(0, 60)).size).toBeGreaterThan(1);
  });
});

describe('overviewSubset', () => {
  it('takes a prefix of at most max glyphs', () => {
    // #given
    const g = sampleGlyphs(files, 300, 'o/demo');

    // #when
    const sub = overviewSubset(g, 50);

    // #then
    expect(sub.chars).toEqual(g.chars.slice(0, 50));
    expect(sub.file).toEqual(g.file.slice(0, 50));
    expect(overviewSubset(g, 10_000).chars).toHaveLength(g.chars.length);
  });
});

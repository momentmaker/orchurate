import { describe, expect, it } from 'vitest';
import { FALLBACK_GLYPH, isRenderable, layoutAtlas } from '../../../src/orchard/atlas-layout';

describe('atlas layout', () => {
  it('keeps renderable characters and maps the rest to the fallback', () => {
    // #when
    const atlas = layoutAtlas(['a', '{', '🌱', '你', 'a', 'é']);

    // #then
    expect(atlas.chars[0]).toBe(FALLBACK_GLYPH);
    expect(atlas.chars).toContain('a');
    expect(atlas.chars).toContain('é');
    expect(atlas.chars).not.toContain('🌱');
    expect(atlas.indexOf('🌱')).toBe(0);
    expect(atlas.indexOf('你')).toBe(0);
    expect(atlas.indexOf('a')).toBe(atlas.chars.indexOf('a'));
  });

  it('builds a grid large enough for every glyph', () => {
    // #when
    const atlas = layoutAtlas(Array.from('abcdefghij'));

    // #then
    expect(atlas.cols * atlas.rows).toBeGreaterThanOrEqual(atlas.chars.length);
  });

  it('rejects multi-character strings', () => {
    // #then
    expect(isRenderable('ab')).toBe(false);
    expect(isRenderable('é')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { clampToSafe, tagInsets } from '../../../src/orchard/tags';

describe('tag safe area', () => {
  it('keeps the wordmark row and the dock clear on a laptop', () => {
    // #when
    const insets = tagInsets(1440);

    // #then
    expect(insets.top).toBeGreaterThanOrEqual(56);
    expect(insets.bottom).toBeGreaterThanOrEqual(72);
  });

  it('keeps the caption and dock clear on a phone', () => {
    // #then
    expect(tagInsets(390).bottom).toBeGreaterThanOrEqual(190);
  });

  it('clamps an anchor that falls under the header or past the edges', () => {
    // #given
    const insets = { top: 60, right: 80, bottom: 80, left: 80 };

    // #when
    const p = clampToSafe(10, 20, 1000, 800, insets);
    const q = clampToSafe(990, 790, 1000, 800, insets);

    // #then
    expect(p).toEqual({ x: 80, y: 60 });
    expect(q).toEqual({ x: 920, y: 720 });
  });
});

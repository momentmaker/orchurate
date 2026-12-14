import { describe, expect, it } from 'vitest';
import type { Seed } from '../../../src/lib/types';
import { CLEARING_RADIUS } from '../../../src/orchard/spiral';
import { NURSERY_INNER, NURSERY_MAX, nearestSeed, nurseryPositions, seedGlyphCount, seedScale, visibleSeeds } from '../../../src/orchard/nursery';

const now = new Date('2026-12-29T00:00:00Z');

describe('seed growth', () => {
  it('starts at a quarter and is full grown after four weeks', () => {
    // #then
    expect(seedScale('2026-12-29T00:00:00Z', now)).toBeCloseTo(0.25);
    expect(seedScale('2026-12-15T00:00:00Z', now)).toBeCloseTo(0.625);
    expect(seedScale('2026-12-01T00:00:00Z', now)).toBe(1);
    expect(seedScale('2025-01-01T00:00:00Z', now)).toBe(1);
  });

  it('never shrinks below a quarter for future dates', () => {
    // #then
    expect(seedScale('2027-01-05T00:00:00Z', now)).toBeCloseTo(0.25);
  });

  it('uses two glyphs per visible character, clamped to 30–120', () => {
    // #then
    expect(seedGlyphCount('hi')).toBe(30);
    expect(seedGlyphCount('a'.repeat(40))).toBe(80);
    expect(seedGlyphCount('a b'.repeat(100))).toBe(120);
  });
});

describe('nursery layout', () => {
  it('keeps the newest 60 seeds', () => {
    // #given
    const seeds: Seed[] = Array.from({ length: 70 }, (_, i) => ({ author: `a${i}`, text: 't', createdAt: '', golden: false }));

    // #then
    expect(visibleSeeds(seeds)).toHaveLength(NURSERY_MAX);
    expect(visibleSeeds(seeds)[0].author).toBe('a0');
  });

  it('rings the seeds around the clearing center, the same way every time', () => {
    // #when
    const spots = nurseryPositions(60);

    // #then
    expect(spots).toEqual(nurseryPositions(60));
    for (const s of spots) {
      const r = Math.hypot(s.x, s.z);
      expect(r).toBeGreaterThanOrEqual(NURSERY_INNER);
      expect(r).toBeLessThanOrEqual(CLEARING_RADIUS * 0.7);
    }
  });

  it('grows a seed with an unreadable date to full size instead of vanishing', () => {
    // #then
    expect(seedScale('not a date', new Date('2026-12-14T00:00:00Z'))).toBe(1);
  });

  it('finds the seed under the pointer', () => {
    // #given
    const projected = [{ x: 10, y: 10, visible: true }, { x: 50, y: 50, visible: true }, { x: 52, y: 50, visible: false }];

    // #then
    expect(nearestSeed({ x: 49, y: 51 }, projected)).toBe(1);
    expect(nearestSeed({ x: 200, y: 200 }, projected)).toBeNull();
  });
});

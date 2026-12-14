import { describe, expect, it } from 'vitest';
import { LARGE_DOTS, logoDots, logoSvg, SMALL_DOTS } from '../../../src/lib/logo';

describe('logo', () => {
  it('draws the same mark every time', () => {
    // #then
    expect(logoSvg('large')).toBe(logoSvg('large'));
  });

  it('uses fewer, larger dots for small sizes', () => {
    // #when
    const small = logoDots('small');
    const large = logoDots('large');

    // #then
    expect(small).toHaveLength(SMALL_DOTS);
    expect(large).toHaveLength(LARGE_DOTS);
    expect(Math.min(...small.map((d) => d.r))).toBeGreaterThan(Math.max(...large.map((d) => d.r)));
  });

  it('keeps every dot inside the 64×64 box', () => {
    // #then
    for (const d of [...logoDots('small'), ...logoDots('large')]) {
      expect(d.x - d.r).toBeGreaterThanOrEqual(0);
      expect(d.x + d.r).toBeLessThanOrEqual(64);
      expect(d.y - d.r).toBeGreaterThanOrEqual(0);
      expect(d.y + d.r).toBeLessThanOrEqual(64);
    }
  });

  it('always has the amber fruit and an optional background', () => {
    // #then
    expect(logoSvg('small')).toContain('#ffbf47');
    expect(logoSvg('small')).not.toContain('<rect width="64"');
    expect(logoSvg('small', { background: true })).toContain('<rect width="64" height="64" rx="14" fill="#03060c"/>');
  });
});

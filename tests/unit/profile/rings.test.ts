import { describe, expect, it } from 'vitest';
import { RING_MAX_R, ringLayout, ringsSvg, yearTotals } from '../../../src/profile/rings';
import { PROFILE_RINGS_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const orchard = () =>
  fixtureOverview([
    fixtureProject('a', { years: { '2024': 10, '2025': 40 } }),
    fixtureProject('b', { years: { '2025': 60, '2026': 25 } }),
  ]);

describe('rings', () => {
  it('sums commits per year across projects', () => {
    // #then
    expect([...yearTotals(orchard().projects)]).toEqual([
      [2024, 10],
      [2025, 100],
      [2026, 25],
    ]);
  });

  it('puts the oldest year innermost, keeping the 2-to-12 width proportions by count', () => {
    // #when
    const rings = ringLayout(new Map([[2024, 10], [2025, 100], [2026, 25]]));

    // #then
    expect(rings.map((r) => r.year)).toEqual([2024, 2025, 2026]);
    expect(rings[0].r).toBeLessThan(rings[1].r);
    expect(rings[1].width / rings[0].width).toBeCloseTo(12 / 3);
    expect(rings[2].width / rings[0].width).toBeCloseTo(4.5 / 3);
  });

  it('fills the disc even with a short history', () => {
    // #when
    const rings = ringLayout(new Map([[2025, 90], [2026, 3695]]));

    // #then
    const last = rings[rings.length - 1];
    expect(last.r + last.width / 2).toBeCloseTo(RING_MAX_R);
  });

  it('lays this year\'s growing ring over a faint full copy, so it never vanishes', () => {
    // #when
    const svg = ringsSvg(fixtureInput(orchard(), { date: '2026-07-15T06:17:00Z' }), 'day');

    // #then
    const r = /class="grow"[^>]* r="([\d.]+)"/.exec(svg)![1];
    expect(svg).toMatch(new RegExp(`<circle cx="150" cy="135" r="${r}"[^>]*stroke-opacity="0.25"`));
  });

  it('shrinks to fit when there are many years', () => {
    // #when
    const rings = ringLayout(new Map(Array.from({ length: 30 }, (_, i) => [1997 + i, 100] as [number, number])));

    // #then
    const last = rings[rings.length - 1];
    expect(last.r + last.width / 2).toBeLessThanOrEqual(RING_MAX_R + 0.01);
  });

  it('animates only the current year and captions the totals', () => {
    // #when
    const svg = ringsSvg(fixtureInput(orchard(), { date: '2026-07-15T06:17:00Z' }), 'day');

    // #then
    expect(svg.split('class="grow"').length - 1).toBe(1);
    expect(svg).toContain('>135 commits · 3 years</text>');
  });

  it('is well-formed and within budget, even with no history', () => {
    // #given
    const empty = fixtureInput(fixtureOverview([fixtureProject('a')]));

    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = ringsSvg(fixtureInput(orchard()), mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_RINGS_BUDGET);
    }
    expect(xmlProblems(ringsSvg(empty, 'day'))).toEqual([]);
    expect(ringsSvg(empty, 'day')).toContain('>0 commits · 0 years</text>');
  });
});

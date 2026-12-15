import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { walkOrder } from '../../../src/orchard/spiral';
import { BANNER_MARGIN, BANNER_W, bannerLayout, bannerSvg } from '../../../src/profile/banner';
import { PROFILE_BANNER_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const LINES = [15_000, 35_000, 41_000, 42_000, 56_000, 270_000, 288_000, 327_000];
const orchard = (extra: Partial<Overview> = {}): Overview =>
  fixtureOverview(
    [
      ...LINES.map((lines, i) => fixtureProject(`p${i}`, { lines, firstCommit: { t: 1_700_000_000 + i, m: 'init' }, zone: i === 0 ? 'vault' : 'grove' })),
      fixtureProject('sprout', { status: 'seedling', firstCommit: null }),
    ],
    extra,
  );

describe('bannerLayout', () => {
  it('places the trees left to right in walk order, inside the margins', () => {
    // #given
    const input = fixtureInput(orchard());

    // #when
    const layout = bannerLayout(input);

    // #then
    expect(layout.map((t) => t.id)).toEqual(walkOrder(input.overview.projects).map((i) => input.overview.projects[i].entry.id));
    expect(layout.map((t) => t.x)).toEqual([...layout.map((t) => t.x)].sort((a, b) => a - b));
    for (const t of layout) {
      expect(t.x - t.art.radius * t.scale).toBeGreaterThanOrEqual(BANNER_MARGIN - 0.5);
      expect(t.x + t.art.radius * t.scale).toBeLessThanOrEqual(BANNER_W - BANNER_MARGIN + 0.5);
    }
  });

  it('still fits when the orchard has many trees', () => {
    // #given
    const many = fixtureOverview(Array.from({ length: 14 }, (_, i) => fixtureProject(`m${i}`, { lines: 300_000, firstCommit: { t: i, m: 'x' } })));

    // #when
    const layout = bannerLayout(fixtureInput(many));

    // #then
    expect(layout[0].x - layout[0].art.radius * layout[0].scale).toBeGreaterThanOrEqual(BANNER_MARGIN - 0.5);
    expect(layout[13].x + layout[13].art.radius * layout[13].scale).toBeLessThanOrEqual(BANNER_W - BANNER_MARGIN + 0.5);
  });
});

describe('bannerSvg', () => {
  it('is well-formed and within budget in both modes', () => {
    // #given
    const input = fixtureInput(orchard());

    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = bannerSvg(input, mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_BANNER_BUDGET);
    }
  });

  it('stays within budget however many full-grown trees the orchard has', () => {
    // #given
    const big = (n: number): Overview =>
      fixtureOverview(Array.from({ length: n }, (_, i) => fixtureProject(`t${i}`, { lines: 300_000, files: 1600, firstCommit: { t: i, m: 'x' } })));

    // #then
    for (const n of [8, 12, 20]) {
      const svg = bannerSvg(fixtureInput(big(n)), 'night');
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_BANNER_BUDGET);
      expect(xmlProblems(svg)).toEqual([]);
    }
  });

  it('is identical for the same data and date', () => {
    // #then
    expect(bannerSvg(fixtureInput(orchard()), 'day')).toEqual(bannerSvg(fixtureInput(orchard()), 'day'));
  });

  it('shows the moon only at night', () => {
    // #given
    const input = fixtureInput(orchard());

    // #then
    expect(bannerSvg(input, 'night')).toContain('<g class="moon">');
    expect(bannerSvg(input, 'day')).not.toContain('<g class="moon">');
  });

  it('brings fireflies on summer nights and snow in winter', () => {
    // #then
    expect(bannerSvg(fixtureInput(orchard(), { date: '2026-07-15T06:17:00Z' }), 'night')).toContain('class="wb"');
    expect(bannerSvg(fixtureInput(orchard(), { date: '2026-01-15T06:17:00Z' }), 'day')).toContain('class="wf"');
  });

  it('draws the golden anomaly only when the orchard has one', () => {
    // #given
    const anomaly = { char: 'I', projectId: 'p3', message: 'Initial commit', date: '2025-10-09T20:37:38.000Z', glyphIndex: 42 };

    // #then
    expect(bannerSvg(fixtureInput(orchard({ anomaly })), 'day')).toContain('class="anomaly"');
    expect(bannerSvg(fixtureInput(orchard()), 'day')).not.toContain('class="anomaly"');
  });
});

describe('banner delights', () => {
  const DATE = '2026-07-15T06:17:00Z';
  const now = Date.parse(DATE) / 1000;
  const busy = (id: string) =>
    fixtureProject(id, { firstCommit: { t: Date.parse('2025-07-15T09:00:00Z') / 1000, m: 'init' }, commits: [{ t: now - 3600, m: 'x', a: 1, d: 0, f: [] }] });

  it('gives every tree a halo and a grow wrapper, in walk order', () => {
    // #given
    const input = fixtureInput(orchard(), { date: DATE });

    // #when
    const svg = bannerSvg(input, 'night');

    // #then
    expect([svg.match(/class="halo"/g)?.length, svg.includes('animation-delay:0.25s')]).toEqual([bannerLayout(input).length, true]);
  });

  it('shows no sparks and no star on a quiet day', () => {
    // #when
    const svg = bannerSvg(fixtureInput(orchard(), { date: DATE }), 'day');

    // #then
    expect([svg.includes('class="spark"'), svg.includes('class="star"')]).toEqual([false, false]);
  });

  it('shows sparks for recent commits and a star on a release day', () => {
    // #given
    const lively = fixtureInput(fixtureOverview([{ ...busy('kept'), releases: [{ name: 'v1', date: '2026-07-15T01:00:00Z', url: 'https://x' }] }]), { date: DATE });

    // #when
    const svg = bannerSvg(lively, 'day');

    // #then
    expect([svg.match(/class="spark"/g)?.length, svg.includes('class="star"')]).toEqual([2, true]);
  });

  it('blooms a birthday tree', () => {
    // #when
    const svg = bannerSvg(fixtureInput(fixtureOverview([busy('kept')]), { date: DATE }), 'night');

    // #then
    expect(svg.match(/✿/g)).toHaveLength(14);
  });
});

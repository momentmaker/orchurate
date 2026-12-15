import { describe, expect, it } from 'vitest';
import { tileSvg } from '../../../src/profile/tile';
import { PROFILE_TILE_BUDGET } from '../../../scripts/budgets';
import { xmlProblems } from '../../helpers/xml';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const now = new Date('2026-07-15T06:17:00Z').getTime() / 1000;
const recent = (daysAgo: number, m: string) => [{ t: now - daysAgo * 86_400, m, a: 3, d: 1, f: [] }];
const tile = (p = fixtureProject('kept'), mode: 'day' | 'night' = 'day'): string => tileSvg(fixtureInput(fixtureOverview([p])), p, mode);

describe('tileSvg', () => {
  it('is well-formed and within budget in both modes', () => {
    // #then
    for (const mode of ['day', 'night'] as const) {
      const svg = tile(fixtureProject('kept', { lines: 330_000 }), mode);
      expect(xmlProblems(svg)).toEqual([]);
      expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(PROFILE_TILE_BUDGET);
    }
  });

  it('shows the name and the escaped, cut tagline', () => {
    // #when
    const svg = tile(fixtureProject('kept', { name: 'kept', tagline: `Tabs & <windows> ${'z'.repeat(60)}` }));

    // #then
    expect(svg).toContain('>kept</text>');
    expect(svg).toContain('Tabs &amp; &lt;windows&gt;');
    expect(svg).toContain('…</text>');
  });

  it('runs sap and hangs today’s fruit after a recent commit', () => {
    // #when
    const svg = tile(fixtureProject('kept', { commits: recent(2, 'feat: tidy <tabs> & more') }));

    // #then
    expect(svg).toContain('class="sap"');
    expect(svg).toContain('class="fruit"');
    expect(svg).toContain('feat: tidy &lt;tabs&gt; &amp; more');
  });

  it('bears fruit but no sap between 14 and 30 days', () => {
    // #when
    const svg = tile(fixtureProject('kept', { commits: recent(20, 'fix: something') }));

    // #then
    expect(svg).not.toContain('class="sap"');
    expect(svg).toContain('class="fruit"');
  });

  it('stays well-formed when a commit message carries a control character', () => {
    // #when
    const svg = tile(fixtureProject('kept', { commits: recent(1, 'fix: beep\u0007 and escape\u001b') }));

    // #then
    expect(xmlProblems(svg)).toEqual([]);
    expect(svg).toContain('fix: beep and escape');
  });

  it('labels a seedling and gives it neither sap nor fruit', () => {
    // #when
    const svg = tile(fixtureProject('sprout', { status: 'seedling', commits: recent(1, 'feat: first'), firstCommit: null }));

    // #then
    expect(svg).toContain('>seedling</text>');
    expect(svg).not.toContain('class="sap"');
    expect(svg).not.toContain('class="fruit"');
  });

  it('names the tree in its color, and says when it turns a year older', () => {
    // #given
    const p = fixtureProject('kept', { firstCommit: { t: Date.parse('2025-07-15T09:00:00Z') / 1000, m: 'init' } });

    // #when
    const svg = tileSvg(fixtureInput(fixtureOverview([p]), { date: '2026-07-15T06:17:00Z' }), p, 'night');

    // #then
    expect([svg.includes('class="halo"'), svg.includes('turns 1 today'), /<text x="200" y="244" fill="#[0-9a-f]{6}" font-size="15">kept<\/text>/.test(svg)]).toEqual([true, true, true]);
  });
});

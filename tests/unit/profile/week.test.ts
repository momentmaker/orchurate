import { describe, expect, it } from 'vitest';
import { escapeMarkdown, weekItems, weekLine } from '../../../src/profile/week';
import { fixtureInput, fixtureOverview, fixtureProject, fixtureSeed } from '../../helpers/profile-fixture';

const DATE = '2026-07-15T06:17:00Z';
const now = new Date(DATE).getTime() / 1000;
const c = (daysAgo: number, a: number, d: number) => ({ t: now - daysAgo * 86_400, m: 'x', a, d, f: [] });

describe('weekItems', () => {
  it('reports growth and pruning, largest change first', () => {
    // #given
    const o = fixtureOverview([
      fixtureProject('kept', { commits: [c(1, 300, 0), c(2, 20, 8)] }),
      fixtureProject('ehlo', { commits: [c(3, 10, 2_010)] }),
    ]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['ehlo was pruned by 2,000 lines', 'kept grew 312 lines']);
  });

  it('ignores commits outside the 7-day window and nets of zero', () => {
    // #given
    const o = fixtureOverview([fixtureProject('kept', { commits: [c(7, 500, 0), c(-1, 500, 0), c(1, 5, 5)] })]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual([]);
  });

  it('puts a sprouted project first, without a growth item', () => {
    // #given
    const o = fixtureOverview([
      fixtureProject('kept', { commits: [c(1, 50, 0)] }),
      fixtureProject('ehlo', { commits: [c(1, 900, 0)], firstCommit: { t: now - 2 * 86_400, m: 'init' } }),
    ]);

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['ehlo sprouted', 'kept grew 50 lines']);
  });

  it('keeps the seeds item and caps the line at three items', () => {
    // #given
    const o = fixtureOverview(
      ['a', 'b', 'c', 'd'].map((id, i) => fixtureProject(id, { commits: [c(1, 100 * (i + 1), 0)] })),
      { guestbook: [fixtureSeed('2026-07-14T00:00:00Z'), fixtureSeed('2026-07-13T00:00:00Z'), fixtureSeed('2026-06-01T00:00:00Z')] },
    );

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['d grew 400 lines', 'c grew 300 lines', '2 new seeds planted']);
  });

  it('opens with a birthday, which counts toward the cap while the seeds item stays', () => {
    // #given
    const o = fixtureOverview(
      [
        fixtureProject('kept', { firstCommit: { t: Date.parse('2025-07-15T10:00:00Z') / 1000, m: 'init' }, commits: [c(1, 10, 0)] }),
        fixtureProject('a', { commits: [c(1, 500, 0)] }),
        fixtureProject('b', { commits: [c(1, 400, 0)] }),
      ],
      { guestbook: [fixtureSeed('2026-07-14T00:00:00Z')] },
    );

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['kept turns 1 today', 'a grew 500 lines', '1 new seed planted']);
  });

  it('uses the singular for one seed', () => {
    // #given
    const o = fixtureOverview([fixtureProject('a')], { guestbook: [fixtureSeed('2026-07-14T00:00:00Z')] });

    // #then
    expect(weekItems(fixtureInput(o, { date: DATE }))).toEqual(['1 new seed planted']);
  });
});

describe('weekLine', () => {
  it('joins the items after the label', () => {
    // #given
    const o = fixtureOverview([fixtureProject('kept', { commits: [c(1, 12, 0)] })]);

    // #then
    expect(weekLine(fixtureInput(o, { date: DATE }))).toBe('**This week in the orchard:** kept grew 12 lines');
  });

  it('calls a week without news a quiet week', () => {
    // #then
    expect(weekLine(fixtureInput(fixtureOverview([fixtureProject('kept')]), { date: DATE }))).toBe('**This week in the orchard:** a quiet week.');
  });

  it('escapes markdown and HTML in project names', () => {
    // #then
    expect(escapeMarkdown('my_*tool*<b>')).toBe('my\\_\\*tool\\*&lt;b&gt;');
  });
});

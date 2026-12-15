import { describe, expect, it } from 'vitest';
import type { OverviewProject } from '../../../src/lib/types';
import { mixColor, PALETTE } from '../../../src/orchard/seasons';
import {
  ageOn,
  cssHex,
  hueAt,
  HUE_FROM,
  HUE_SPAN,
  isBirthday,
  plantingOrder,
  releasedWithin,
  sapColor,
  SAP_TREE_MIX,
  sparkCount,
  SPARK_MAX,
  treeColorAt,
  treeHues,
  treeNear,
} from '../../../src/orchard/tree-traits';
import { fixtureProject } from '../../helpers/profile-fixture';

const at = (iso: string): number => Date.parse(iso) / 1000;
const born = (id: string, iso: string | null): OverviewProject => fixtureProject(id, { firstCommit: iso === null ? null : { t: at(iso), m: 'init' } });
const released = (id: string, dates: string[]): OverviewProject => ({
  ...fixtureProject(id),
  releases: dates.map((date) => ({ name: 'v1', date, url: 'https://example.com' })),
});

describe('plantingOrder', () => {
  it('orders grove trees by first commit, ties by id, seedlings last by id, and leaves out the vault', () => {
    // #given
    const projects = [
      born('zeta', null),
      born('beta', '2026-03-01T00:00:00Z'),
      born('alpha', '2026-03-01T00:00:00Z'),
      born('old', '2025-01-01T00:00:00Z'),
      born('acorn', null),
      fixtureProject('outside', { zone: 'vault' }),
    ];

    // #then
    expect(plantingOrder(projects).map((p) => p.entry.id)).toEqual(['old', 'alpha', 'beta', 'acorn', 'zeta']);
  });
});

describe('hues', () => {
  it('spaces hues by the golden ratio inside the band', () => {
    // #then
    expect(hueAt(0)).toBe(HUE_FROM);
    for (let i = 0; i < 40; i++) {
      expect(hueAt(i)).toBeGreaterThanOrEqual(HUE_FROM);
      expect(hueAt(i)).toBeLessThan(HUE_FROM + HUE_SPAN);
    }
  });

  it('gives the first trees the colors the owner approved', () => {
    // #then
    expect([0, 1, 2, 3, 4, 5, 6].map(treeColorAt)).toEqual([0x7affed, 0x937aff, 0x7aceff, 0xd67aff, 0x7a8bff, 0x7af7ff, 0xac7aff]);
  });

  it('keeps every older tree’s color when a newer project is planted', () => {
    // #given
    const before = [born('a', '2026-01-01T00:00:00Z'), born('b', '2026-02-01T00:00:00Z')];
    const after = [...before, born('c', '2026-05-01T00:00:00Z')];

    // #when
    const was = treeHues(before);
    const now = treeHues(after);

    // #then
    expect(now.get('a')).toBe(was.get('a'));
    expect(now.get('b')).toBe(was.get('b'));
    expect(new Set(now.values()).size).toBe(3);
  });

  it('keeps the vault violet', () => {
    // #then
    expect(treeHues([fixtureProject('outside', { zone: 'vault' })]).get('outside')).toBe(PALETTE.vault);
  });

  it('derives the near color, the sap color and the CSS hex', () => {
    // #then
    expect(treeNear(0x7affed)).toBe(mixColor(0x7affed, 0xffffff, 0.8));
    expect(sapColor(0x7affed)).toBe(mixColor(PALETTE.amber, 0x7affed, SAP_TREE_MIX));
    expect(cssHex(0x0a0b0c)).toBe('#0a0b0c');
  });
});

describe('birthdays', () => {
  it('celebrates the first-commit anniversary in UTC once a tree is a year old', () => {
    // #given
    const p = born('kept', '2025-06-14T23:30:00Z');

    // #then
    expect(isBirthday(p, new Date('2026-06-14T00:10:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2026-06-15T00:10:00Z'))).toBe(false);
    expect(ageOn(p, new Date('2026-06-14T12:00:00Z'))).toBe(1);
    expect(ageOn(p, new Date('2026-06-13T12:00:00Z'))).toBe(0);
  });

  it('does not celebrate the planting day itself', () => {
    // #then
    expect(isBirthday(born('ehlo', '2026-12-12T10:00:00Z'), new Date('2026-12-12T20:00:00Z'))).toBe(false);
  });

  it('celebrates a Feb 29 tree on Feb 28 in other years', () => {
    // #given
    const p = born('leap', '2024-02-29T12:00:00Z');

    // #then
    expect(isBirthday(p, new Date('2025-02-28T12:00:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2025-03-01T12:00:00Z'))).toBe(false);
    expect(isBirthday(p, new Date('2028-02-29T12:00:00Z'))).toBe(true);
    expect(isBirthday(p, new Date('2028-02-28T12:00:00Z'))).toBe(false);
  });

  it('has no birthday or age without a first commit', () => {
    // #given
    const p = born('seed', null);

    // #then
    expect(isBirthday(p, new Date('2026-06-14T00:00:00Z'))).toBe(false);
    expect(ageOn(p, new Date('2026-06-14T00:00:00Z'))).toBeNull();
  });
});

describe('sparkCount', () => {
  const now = new Date('2026-07-15T06:00:00Z');
  const commits = (n: number, daysAgo = 1) => Array.from({ length: n }, () => ({ t: now.getTime() / 1000 - daysAgo * 86_400, m: 'x', a: 1, d: 0, f: [] }));

  it('counts only the last 7 days, grows with the square root and caps', () => {
    // #then
    expect(sparkCount([], now)).toBe(0);
    expect(sparkCount(commits(3, 8), now)).toBe(0);
    expect(sparkCount(commits(1), now)).toBe(2);
    expect(sparkCount(commits(6), now)).toBe(4);
    expect(sparkCount(commits(50), now)).toBe(SPARK_MAX);
  });
});

describe('releasedWithin', () => {
  const now = new Date('2026-12-15T06:17:00Z');

  it('is true for a release in the last 24 hours', () => {
    // #then
    expect(releasedWithin([released('kept', ['2026-12-14T13:32:31Z'])], now)).toBe(true);
  });

  it('is false for older, future or unreadable release dates', () => {
    // #then
    expect(releasedWithin([released('kept', ['2026-12-14T06:16:00Z'])], now)).toBe(false);
    expect(releasedWithin([released('kept', ['2026-12-15T11:57:32Z'])], now)).toBe(false);
    expect(releasedWithin([released('kept', ['not a date'])], now)).toBe(false);
    expect(releasedWithin([fixtureProject('none')], now)).toBe(false);
  });
});

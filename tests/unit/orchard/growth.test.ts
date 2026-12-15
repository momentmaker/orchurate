import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, Zone } from '../../../src/lib/types';
import {
  fileBirths, glyphBirthDays, GROW_SECONDS, growClock, growStills, growWindow, plantedAt, segmentBirthDays, toDays,
} from '../../../src/orchard/growth';

const DAY = 86_400;
const commit = (t: number, f: number[]): CommitRecord => ({ t, m: 'm', a: 1, d: 0, f });
const project = (id: string, zone: Zone, planted: number | null): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: planted === null ? null : { t: planted, m: 'init' },
});

describe('fileBirths', () => {
  it('prefers the harvested first-commit times', () => {
    // #when
    const births = fileBirths(3, 100, [150, 0, 300], [commit(500, [0, 1])]);

    // #then
    expect(births).toEqual([150, 500, 300]);
  });

  it('falls back to the oldest recorded commit, then to the planting', () => {
    // #when
    const births = fileBirths(3, 100, undefined, [commit(500, [0]), commit(200, [0, 1])]);

    // #then
    expect(births).toEqual([200, 200, 100]);
  });

  it('never dates a file before its tree was planted', () => {
    // #then
    expect(fileBirths(1, 100, [50], [])).toEqual([100]);
  });
});

describe('birth days', () => {
  it('dates each glyph by its file and unknown files by the planting', () => {
    // #when
    const days = glyphBirthDays([0, 1, -1], [DAY * 2, DAY * 3], DAY);

    // #then
    expect(Array.from(days)).toEqual([2, 3, 1]);
  });

  it('dates each branch by its oldest file, on both of its vertices', () => {
    // #when
    const days = segmentBirthDays([[0, 1], [1], []], [DAY * 2, DAY * 3], DAY);

    // #then
    expect(Array.from(days)).toEqual([2, 2, 3, 3, 1, 1]);
  });

  it.each([['NaN', Number.NaN], ['Infinity', Number.POSITIVE_INFINITY], ['-Infinity', Number.NEGATIVE_INFINITY]])(
    'treats a %s birth as unknown and dates the branch by its planting',
    (_name, birth) => {
      // #when
      const days = segmentBirthDays([[0]], [birth], DAY);

      // #then
      expect(Array.from(days)).toEqual([1, 1]);
    },
  );

  it('ignores an unknown birth next to a known one', () => {
    // #when
    const days = segmentBirthDays([[0, 1]], [Number.NaN, DAY * 4], DAY);

    // #then
    expect(Array.from(days)).toEqual([4, 4]);
  });

  it('dates a branch holding a very large number of files without overflowing the stack', () => {
    // #given
    const count = 200_000;
    const files = Array.from({ length: count }, (_, i) => i);
    const births = Array.from({ length: count }, () => DAY * 5);

    // #when
    const days = segmentBirthDays([files], births, DAY);

    // #then
    expect(Array.from(days)).toEqual([5, 5]);
  });
});

describe('growWindow', () => {
  it('runs from the earliest grove planting to now, leaving the vault out', () => {
    // #given
    const now = new Date(1_800_000_000 * 1000);

    // #when
    const window = growWindow([project('v', 'vault', 1_700_000_000), project('a', 'grove', 1_770_000_000), project('b', 'grove', 1_760_000_000)], now);

    // #then
    expect(window).toEqual({ start: 1_760_000_000, end: 1_800_000_000 });
  });

  it('plants seedlings at the very end', () => {
    // #then
    expect(plantedAt(project('s', 'grove', null), { start: 1, end: 9 })).toBe(9);
  });
});

describe('growClock and growStills', () => {
  it('sweeps the window over the replay', () => {
    // #given
    const window = { start: 1000, end: 2000 };

    // #then
    expect(growClock(0, window)).toBe(1000);
    expect(growClock(GROW_SECONDS / 2, window)).toBe(1500);
    expect(growClock(GROW_SECONDS * 3, window)).toBe(2000);
  });

  it('runs the same clock over a shorter span when asked', () => {
    // #given
    const window = { start: 0, end: 100 };

    // #then
    expect([growClock(2, window, 4), growClock(4, window, 4), growClock(GROW_SECONDS / 2, window)]).toEqual([50, 100, 50]);
  });

  it('takes five evenly spaced stills ending today', () => {
    // #then
    expect(growStills({ start: 0, end: 500 })).toEqual([100, 200, 300, 400, 500]);
  });

  it('converts seconds to days', () => {
    // #then
    expect(toDays(DAY * 4)).toBe(4);
  });
});

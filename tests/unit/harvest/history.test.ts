import { describe, expect, it } from 'vitest';
import { MESSAGE_MAX, parseGitLog } from '../../../harvest/history';

const RS = '\x1e';
const US = '\x1f';

function record(time: number, subject: string, numstat: string[]): string {
  return `${RS}${time}${US}${subject}\n\n${numstat.join('\n')}\n`;
}

const pathIndex = new Map([
  ['src/a.ts', 0],
  ['src/b.ts', 1],
]);

describe('parseGitLog', () => {
  const output =
    record(200, 'feat: second', ['10\t2\tsrc/a.ts', '3\t0\tsrc/b.ts', '5\t5\tdeleted/old.ts']) +
    record(100, 'chore: first', ['1\t0\tsrc/a.ts', '-\t-\tlogo.png']);

  it('parses commits newest first with counts and touched files', () => {
    // #then
    expect(parseGitLog(output, pathIndex).commits).toEqual([
      { t: 200, m: 'feat: second', a: 18, d: 7, f: [0, 1] },
      { t: 100, m: 'chore: first', a: 1, d: 0, f: [0] },
    ]);
  });

  it('counts commits per UTC year across the whole log, past the detail cap', () => {
    // #given
    const log =
      record(1_735_689_600, 'new year', ['1\t0\tsrc/a.ts']) +
      record(1_735_689_599, 'last second of 2024', ['1\t0\tsrc/a.ts']) +
      record(1_700_000_100, 'b', ['1\t0\tsrc/a.ts']) +
      record(1_700_000_000, 'a', ['1\t0\tsrc/a.ts']);

    // #when
    const { totals, commits } = parseGitLog(log, pathIndex, 1);

    // #then
    expect(commits).toHaveLength(1);
    expect(totals.years).toEqual({ '2025': 1, '2024': 1, '2023': 2 });
  });

  it('totals every commit', () => {
    // #then
    expect(parseGitLog(output, pathIndex).totals).toEqual({ commits: 2, added: 19, deleted: 7, years: { '1970': 2 } });
  });

  it('caps detailed commits but not totals', () => {
    // #given
    const many = Array.from({ length: 5 }, (_, i) => record(500 - i, `c${i}`, ['1\t1\tsrc/a.ts'])).join('');

    // #when
    const { commits, totals } = parseGitLog(many, pathIndex, 3);

    // #then
    expect(commits.map((c) => c.m)).toEqual(['c0', 'c1', 'c2']);
    expect(totals.commits).toBe(5);
  });

  it('truncates long messages by code points', () => {
    // #given
    const long = '🌱'.repeat(MESSAGE_MAX + 10);

    // #when
    const { commits } = parseGitLog(record(1, long, []), pathIndex);

    // #then
    expect(Array.from(commits[0].m)).toHaveLength(MESSAGE_MAX);
    expect(commits[0].m).not.toMatch(/[\uD800-\uDBFF]$/);
  });

  it('reports the oldest commit as first', () => {
    // #then
    expect(parseGitLog(output, pathIndex).first).toEqual({ t: 100, m: 'chore: first' });
  });

  it('returns nothing for empty output', () => {
    // #then
    expect(parseGitLog('', pathIndex)).toEqual({ commits: [], totals: { commits: 0, added: 0, deleted: 0, years: {} }, first: null, births: [0, 0] });
  });

  it('records when each file first appeared, across the whole history', () => {
    // #when
    const { births } = parseGitLog(output, pathIndex, 1);

    // #then
    expect(births).toEqual([100, 200]);
  });
});

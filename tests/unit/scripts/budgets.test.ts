import { describe, expect, it } from 'vitest';
import { checkBudgets, DETAIL_BUDGET, JS_BUDGET, OG_BUDGET, OVERVIEW_BUDGET } from '../../../scripts/budgets';

describe('checkBudgets', () => {
  it('passes files within budget', () => {
    // #then
    expect(
      checkBudgets([
        { path: 'dist/_astro/a.js', gzBytes: JS_BUDGET / 2, bytes: 0 },
        { path: 'dist/_astro/b.js', gzBytes: JS_BUDGET / 2, bytes: 0 },
        { path: 'dist/data/overview.json', gzBytes: OVERVIEW_BUDGET, bytes: 0 },
        { path: 'dist/data/kept.json', gzBytes: DETAIL_BUDGET, bytes: 0 },
      ]),
    ).toEqual([]);
  });

  it('sums all JavaScript', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/_astro/a.js', gzBytes: JS_BUDGET, bytes: 0 },
      { path: 'dist/_astro/b.js', gzBytes: 1, bytes: 0 },
    ]);

    // #then
    expect(problems[0]).toMatch(new RegExp(`^JavaScript is .* over the ${JS_BUDGET / 1024}\\.0 KB budget$`));
  });

  it('checks overview and detail files against their own budgets', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/data/overview.json', gzBytes: OVERVIEW_BUDGET + 1, bytes: 0 },
      { path: 'dist/data/kept.json', gzBytes: DETAIL_BUDGET + 1, bytes: 0 },
    ]);

    // #then
    expect(problems).toHaveLength(2);
    expect(problems[1]).toMatch(/kept\.json .* over the 250\.0 KB budget/);
  });

  it('limits share images by file size', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/og/home.png', gzBytes: 1, bytes: OG_BUDGET },
      { path: 'dist/og/kept.png', gzBytes: 1, bytes: OG_BUDGET + 1 },
    ]);

    // #then
    expect(problems).toEqual(['dist/og/kept.png is 600.0 KB, over the 600.0 KB budget']);
  });
});

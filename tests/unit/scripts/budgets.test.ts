import { describe, expect, it } from 'vitest';
import { checkBudgets, DETAIL_BUDGET, JS_BUDGET, OVERVIEW_BUDGET } from '../../../scripts/budgets';

describe('checkBudgets', () => {
  it('passes files within budget', () => {
    expect(
      checkBudgets([
        { path: 'dist/_astro/a.js', gzBytes: JS_BUDGET / 2 },
        { path: 'dist/_astro/b.js', gzBytes: JS_BUDGET / 2 },
        { path: 'dist/data/overview.json', gzBytes: OVERVIEW_BUDGET },
        { path: 'dist/data/kept.json', gzBytes: DETAIL_BUDGET },
      ]),
    ).toEqual([]);
  });

  it('sums all JavaScript', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/_astro/a.js', gzBytes: JS_BUDGET },
      { path: 'dist/_astro/b.js', gzBytes: 1 },
    ]);

    // #then
    expect(problems[0]).toMatch(/^JavaScript is .* over the 300\.0 KB budget$/);
  });

  it('checks overview and detail files against their own budgets', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/data/overview.json', gzBytes: OVERVIEW_BUDGET + 1 },
      { path: 'dist/data/kept.json', gzBytes: DETAIL_BUDGET + 1 },
    ]);

    // #then
    expect(problems).toHaveLength(2);
    expect(problems[1]).toMatch(/kept\.json .* over the 250\.0 KB budget/);
  });
});

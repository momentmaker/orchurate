import { describe, expect, it } from 'vitest';
import {
  checkBudgets,
  DETAIL_BUDGET,
  JS_BUDGET,
  OG_BUDGET,
  OVERVIEW_BUDGET,
  PROFILE_BANNER_BUDGET,
  PROFILE_RINGS_BUDGET,
  PROFILE_TILE_BUDGET,
} from '../../../scripts/budgets';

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

describe('profile budgets', () => {
  it('passes profile images at their budgets', () => {
    // #then
    expect(
      checkBudgets([
        { path: 'dist/profile/banner-day.svg', gzBytes: 0, bytes: PROFILE_BANNER_BUDGET },
        { path: 'dist/profile/tree-kept-night.svg', gzBytes: 0, bytes: PROFILE_TILE_BUDGET },
        { path: 'dist/profile/rings-day.svg', gzBytes: 0, bytes: PROFILE_RINGS_BUDGET },
      ]),
    ).toEqual([]);
  });

  it('flags each kind of profile image over its own budget', () => {
    // #when
    const problems = checkBudgets([
      { path: 'dist/profile/banner-night.svg', gzBytes: 0, bytes: PROFILE_BANNER_BUDGET + 1 },
      { path: 'dist/profile/tree-kept-day.svg', gzBytes: 0, bytes: PROFILE_TILE_BUDGET + 1 },
      { path: 'dist/profile/rings-night.svg', gzBytes: 0, bytes: PROFILE_RINGS_BUDGET + 1 },
    ]);

    // #then
    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^dist\/profile\/banner-night\.svg is .* over the 350\.0 KB budget$/);
    expect(problems[1]).toMatch(/over the 150\.0 KB budget$/);
    expect(problems[2]).toMatch(/over the 60\.0 KB budget$/);
  });
});

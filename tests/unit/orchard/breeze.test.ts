import { describe, expect, it } from 'vitest';
import { createBreeze, crossed, GUST_GAP_MAX, GUST_GAP_MIN, GUST_SPAN, GUST_SPEED, gustAt } from '../../../src/orchard/breeze';

const constant = (v: number) => (): number => v;

describe('breeze', () => {
  it('keeps gust strength between calm and full everywhere', () => {
    // #given
    const breeze = createBreeze();

    // #when
    const strengths: number[] = [];
    for (let t = 0; t < 120; t += 0.25) {
      const g = breeze.update(t, 0, 0);
      for (let x = -40; x <= 40; x += 10) strengths.push(gustAt(g, x, 0));
    }

    // #then
    expect(strengths.every((s) => s >= 0 && s <= 1)).toBe(true);
    expect(Math.max(...strengths)).toBeGreaterThan(0.5);
  });

  it('moves a gust front across at the set speed', () => {
    // #given
    const breeze = createBreeze(constant(0));
    const first = breeze.update(GUST_GAP_MIN + 1, 0, 0);

    // #when
    const later = breeze.update(GUST_GAP_MIN + 2, 0, 0);

    // #then
    expect(later.id).toBe(first.id);
    expect(later.front - first.front).toBeCloseTo(GUST_SPEED);
  });

  it('starts each gust between the shortest and longest gap after the last one began', () => {
    // #given
    const breeze = createBreeze();
    const starts: number[] = [];
    let id = -1;

    // #when
    for (let t = 0; t < 300; t += 0.05) {
      const g = breeze.update(t, 0, 0);
      if (g.id !== id && g.strength > 0) {
        id = g.id;
        starts.push(t);
      }
    }
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);

    // #then
    expect(gaps.length).toBeGreaterThan(10);
    gaps.forEach((gap) => {
      expect(gap).toBeGreaterThanOrEqual(GUST_GAP_MIN - 0.1);
      expect(gap).toBeLessThanOrEqual(GUST_GAP_MAX + 0.1);
    });
  });

  it('finishes a gust before the next one can start', () => {
    // #then
    expect(GUST_SPAN / GUST_SPEED).toBeLessThanOrEqual(GUST_GAP_MIN);
  });

  it('notices the front passing a tree exactly once', () => {
    // #given
    const breeze = createBreeze(constant(0));
    let previous = Number.NEGATIVE_INFINITY;
    let id = -1;
    let passes = 0;

    // #when
    for (let t = GUST_GAP_MIN; t < GUST_GAP_MIN + GUST_SPAN / GUST_SPEED; t += 1 / 60) {
      const g = breeze.update(t, 0, 0);
      if (g.id !== id) {
        id = g.id;
        previous = Number.NEGATIVE_INFINITY;
      }
      if (crossed(g, previous, 5, 0)) passes += 1;
      previous = g.front;
    }

    // #then
    expect(passes).toBe(1);
  });

  it('leaves trees upwind of the gust alone', () => {
    // #given
    const breeze = createBreeze(constant(0));
    const start = createBreeze(constant(0)).update(GUST_GAP_MIN + 0.006, 0, 0);
    const x = -30 * start.dirX;
    const z = -30 * start.dirZ;
    let previous = Number.NEGATIVE_INFINITY;
    let id = -1;
    let passes = 0;

    // #when
    for (let t = GUST_GAP_MIN + 0.006; t < GUST_GAP_MIN + GUST_SPAN / GUST_SPEED; t += 1 / 60) {
      const g = breeze.update(t, 0, 0);
      if (g.id !== id) {
        id = g.id;
        previous = Number.NEGATIVE_INFINITY;
      }
      if (crossed(g, previous, x, z)) passes += 1;
      previous = g.front;
    }

    // #then
    expect(passes).toBe(0);
  });
});

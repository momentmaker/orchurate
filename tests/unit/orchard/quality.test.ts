import { describe, expect, it } from 'vitest';
import { createQualityController, densityForBudget, glyphBudget, targetFpsFor, type QualityController } from '../../../src/orchard/quality';

function run(controller: QualityController, fps: number, ms: number, start = 0): number {
  let changes = 0;
  for (let t = start; t <= start + ms; t += 1000 / fps) if (controller.tick(t)) changes++;
  return changes;
}

describe('budgets', () => {
  it('uses 60k on desktop and 20k on phones', () => {
    // #then
    expect(glyphBudget(false)).toBe(60000);
    expect(glyphBudget(true)).toBe(20000);
  });

  it('targets 50 fps on desktop and 30 on phones', () => {
    // #then
    expect(targetFpsFor(false)).toBe(50);
    expect(targetFpsFor(true)).toBe(30);
  });

  it('scales density to fit the budget', () => {
    // #then
    expect(densityForBudget(30000, 60000)).toBe(1);
    expect(densityForBudget(120000, 60000)).toBe(0.5);
    expect(densityForBudget(0, 60000)).toBe(1);
  });
});

describe('createQualityController', () => {
  it('keeps full density when fast enough', () => {
    // #given
    const q = createQualityController({ targetFps: 50, minDensity: 0.25 });

    // #when
    run(q, 60, 3500);

    // #then
    expect(q.density()).toBe(1);
    expect(q.calibrated()).toBe(true);
  });

  it('lowers density when slow, never below the floor', () => {
    // #given
    const q = createQualityController({ targetFps: 50, minDensity: 0.25 });

    // #when
    run(q, 10, 3500);

    // #then
    expect(q.density()).toBe(0.25);
  });

  it('stops adjusting after three seconds', () => {
    // #given
    const q = createQualityController({ targetFps: 50, minDensity: 0.1 });
    run(q, 60, 3500);

    // #then
    expect(run(q, 5, 5000, 4000)).toBe(0);
  });
});

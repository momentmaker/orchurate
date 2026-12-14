const WINDOW_MS = 1000;
const WINDOWS = 3;

export interface QualityController {
  tick(nowMs: number): boolean;
  density(): number;
  calibrated(): boolean;
}

export function glyphBudget(isPhone: boolean): number {
  return isPhone ? 20000 : 60000;
}

export function targetFpsFor(isPhone: boolean): number {
  return isPhone ? 30 : 50;
}

export function densityForBudget(total: number, budget: number): number {
  return total <= budget ? 1 : budget / total;
}

export function createQualityController(opts: { targetFps: number; minDensity: number }): QualityController {
  let density = 1;
  let windowStart: number | null = null;
  let frames = 0;
  let windowsDone = 0;

  return {
    tick(nowMs: number): boolean {
      if (windowsDone >= WINDOWS) return false;
      if (windowStart === null) {
        windowStart = nowMs;
        return false;
      }
      frames += 1;
      const elapsed = nowMs - windowStart;
      if (elapsed < WINDOW_MS) return false;
      const fps = (frames * 1000) / elapsed;
      windowStart = nowMs;
      frames = 0;
      windowsDone += 1;
      if (fps >= opts.targetFps * 0.9) return false;
      const next = Math.max(opts.minDensity, density * (fps / opts.targetFps));
      const changed = next !== density;
      density = next;
      return changed;
    },
    density: () => density,
    calibrated: () => windowsDone >= WINDOWS,
  };
}

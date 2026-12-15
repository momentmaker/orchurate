export const DAYDREAM_MS = 60_000;
export const DAYDREAM_PITCH_DEG = 12;
export const DAYDREAM_YAW_DEG = 5;
export const DAYDREAM_CYCLE_S = 40;
export const DAYDREAM_IN_RATE = 0.5;
export const DAYDREAM_OUT_RATE = 5;
const RAD = Math.PI / 180;

export function daydreamWanted(idleMs: number, busy: boolean): boolean {
  return !busy && idleMs >= DAYDREAM_MS;
}

export function stepDaydream(amount: number, wanted: boolean, dt: number): number {
  const rate = wanted ? DAYDREAM_IN_RATE : DAYDREAM_OUT_RATE;
  const next = amount + ((wanted ? 1 : 0) - amount) * (1 - Math.exp(-dt * rate));
  return next < 1e-4 && !wanted ? 0 : next;
}

export function daydreamLean(amount: number, nowSec: number): { yaw: number; pitch: number } {
  if (amount === 0) return { yaw: 0, pitch: 0 };
  const cycle = (2 * Math.PI * nowSec) / DAYDREAM_CYCLE_S;
  return {
    yaw: amount * DAYDREAM_YAW_DEG * RAD * Math.sin(cycle * 0.5),
    pitch: amount * DAYDREAM_PITCH_DEG * RAD * (0.75 + 0.25 * Math.sin(cycle)),
  };
}

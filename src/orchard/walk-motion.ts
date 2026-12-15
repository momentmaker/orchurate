import type { V3 } from './camera';

export const SPRING_RATE = 3.2;
export const MAX_T_SPEED = 0.8;
export const GLIDE_RATE = 5;
export const GLIDE_SPEED = 3;
export const CAP_RATE = 3;
export const GAZE_RATE = 5;
export const BOB_HEIGHT = 0.06;
export const PHONE_BOB_HEIGHT = 0.04;
export const BOB_ROLL_DEG = 0.3;
export const STEP_LENGTH = 1.6;
export const BOB_FULL_SPEED = 8;
export const BOB_FADE_RATE = 6;
export const MAX_FRAME_DT = 0.25;
const SUBSTEP = 1 / 120;
const RAD = Math.PI / 180;

export interface WalkState {
  t: number;
  v: number;
}

export interface GazeState {
  dir: V3;
  v: V3;
}

export interface BobState {
  phase: number;
  amp: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function stepWalk(s: WalkState, target: number, dt: number, maxSpeed = MAX_T_SPEED, rate = SPRING_RATE): WalkState {
  let { t, v } = s;
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const a = rate * rate * (target - t) - 2 * rate * v;
    v = clamp(v + a * h, -maxSpeed, maxSpeed);
    t += v * h;
  }
  return { t, v };
}

export function stepCap(current: number, wanted: number, dt: number): number {
  const most = CAP_RATE * dt;
  return current + clamp(wanted - current, -most, most);
}

export function stepGaze(s: GazeState, wanted: V3, dt: number): GazeState {
  const dir: V3 = [...s.dir];
  const v: V3 = [...s.v];
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    for (let c = 0; c < 3; c++) {
      v[c] += (GAZE_RATE * GAZE_RATE * (wanted[c] - dir[c]) - 2 * GAZE_RATE * v[c]) * h;
      dir[c] += v[c] * h;
    }
  }
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  return { dir: [dir[0] / l, dir[1] / l, dir[2] / l], v };
}

export function stepBob(s: BobState, distance: number, dt: number, walking: boolean): BobState {
  const speed = dt > 0 ? distance / dt : 0;
  const goal = walking ? Math.min(1, speed / BOB_FULL_SPEED) : 0;
  const k = 1 - Math.exp(-dt * BOB_FADE_RATE);
  const eased = s.amp + (goal - s.amp) * k;
  return { phase: s.phase + (distance / STEP_LENGTH) * 2 * Math.PI, amp: goal === 0 && eased < 1e-4 ? 0 : eased };
}

export function bobOffset(s: BobState, height: number): { y: number; roll: number } {
  if (s.amp === 0) return { y: 0, roll: 0 };
  return { y: s.amp * height * Math.sin(s.phase), roll: s.amp * BOB_ROLL_DEG * RAD * Math.sin(s.phase / 2) };
}

export function frameDt(elapsedMs: number): number {
  return Math.min(MAX_FRAME_DT, Math.max(0, elapsedMs) / 1000);
}

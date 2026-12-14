export type V3 = [number, number, number];

export interface CameraState {
  t: number;
  target: number;
}

export const CAMERA_DISTANCE = 18;
export const CAMERA_HEIGHT = 6;
export const LOOK_HEIGHT = 5.5;

export function clampTarget(target: number, count: number): number {
  return Math.min(Math.max(target, 0), Math.max(0, count - 1));
}

export function stepCamera(s: CameraState, dt: number, rate = 4): CameraState {
  const k = 1 - Math.exp(-dt * rate);
  return { t: s.t + (s.target - s.t) * k, target: s.target };
}

export function stepSway(amplitude: number, idle: boolean, dt: number, rate = 0.8): number {
  const k = 1 - Math.exp(-dt * rate);
  return amplitude + ((idle ? 1 : 0) - amplitude) * k;
}

export function pointOnPath(t: number, positions: { x: number; z: number }[]): { x: number; z: number } {
  const clamped = clampTarget(t, positions.length);
  const i = Math.floor(clamped);
  const j = Math.min(i + 1, positions.length - 1);
  const f = clamped - i;
  return {
    x: positions[i].x + (positions[j].x - positions[i].x) * f,
    z: positions[i].z + (positions[j].z - positions[i].z) * f,
  };
}

export function cameraPose(
  t: number,
  positions: { x: number; z: number }[],
  sway: number,
  distanceScale = 1,
): { position: V3; lookAt: V3 } {
  const p = pointOnPath(t, positions);
  return {
    position: [p.x + Math.sin(sway) * 1.5, CAMERA_HEIGHT + (distanceScale - 1) * 2, p.z + CAMERA_DISTANCE * distanceScale],
    lookAt: [p.x, LOOK_HEIGHT, p.z],
  };
}

export function scrollForIndex(i: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return trackTop;
  const travel = Math.max(0, trackHeight - viewport);
  return trackTop + (clampTarget(i, count) / (count - 1)) * travel;
}

export function indexForScroll(scrollY: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return 0;
  const travel = Math.max(1, trackHeight - viewport);
  const progress = Math.min(1, Math.max(0, (scrollY - trackTop) / travel));
  return progress * (count - 1);
}

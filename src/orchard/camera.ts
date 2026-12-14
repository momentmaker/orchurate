import type { Station } from './spiral';

export type V3 = [number, number, number];

export interface CameraState {
  t: number;
  target: number;
}

export interface Pose {
  position: V3;
  lookAt: V3;
}

export const CAMERA_DISTANCE = 18;
export const CAMERA_HEIGHT = 6;
export const LOOK_HEIGHT = 5.5;
export const ORBIT_DEG = 20;
export const OPENING_DISTANCE = 2.2;
export const OPENING_HEIGHT = 9;
export const OPENING_SHIFT = 9;
export const CLEARING_PITCH_DEG = 60;
export const CLEARING_MARGIN = 1.15;
export const VFOV_DEG = 50;
export const LEAN_YAW_DEG = 3;
export const LEAN_PITCH_DEG = 2;
const RAD = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function clampTarget(target: number, count: number): number {
  return clamp(target, 0, Math.max(0, count - 1));
}

export function stepCamera(s: CameraState, dt: number, rate = 4): CameraState {
  const k = 1 - Math.exp(-dt * rate);
  return { t: s.t + (s.target - s.t) * k, target: s.target };
}

export function stepSway(amplitude: number, idle: boolean, dt: number, rate = 0.8): number {
  const k = 1 - Math.exp(-dt * rate);
  return amplitude + ((idle ? 1 : 0) - amplitude) * k;
}

export function scrollForIndex(i: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return trackTop;
  const travel = Math.max(0, trackHeight - viewport);
  return trackTop + (clampTarget(i, count) / (count - 1)) * travel;
}

export function indexForScroll(scrollY: number, count: number, trackTop: number, trackHeight: number, viewport: number): number {
  if (count <= 1) return 0;
  const travel = Math.max(1, trackHeight - viewport);
  const progress = clamp((scrollY - trackTop) / travel, 0, 1);
  return progress * (count - 1);
}

export function distanceScaleFor(aspect: number): number {
  return aspect >= 1 ? 1 : Math.min(1.7, 1 + (1 - aspect) * 0.9);
}

function treePose(tree: { x: number; z: number }, outward: { x: number; z: number }, alpha: number, scale: number): Pose {
  const d = CAMERA_DISTANCE * scale;
  const c = Math.cos(alpha);
  const s = Math.sin(alpha);
  const ox = outward.x * c - outward.z * s;
  const oz = outward.x * s + outward.z * c;
  return { position: [tree.x + ox * d, CAMERA_HEIGHT + (scale - 1) * 2, tree.z + oz * d], lookAt: [tree.x, LOOK_HEIGHT, tree.z] };
}

function poseAt(station: Station, t: number, index: number, aspect: number, reducedMotion: boolean): Pose {
  const scale = distanceScaleFor(aspect);
  if (station.kind === 'tree') {
    const orbit = ORBIT_DEG * RAD;
    const alpha = reducedMotion ? 0 : clamp((t - index) * 2 * orbit, -orbit, orbit);
    return treePose(station.tree, station.outward, alpha, scale);
  }
  if (station.kind === 'opening') {
    const d = CAMERA_DISTANCE * OPENING_DISTANCE * scale;
    const { anchor, outward } = station;
    const right = { x: outward.z, z: -outward.x };
    return {
      position: [anchor.x + outward.x * d, OPENING_HEIGHT, anchor.z + outward.z * d],
      lookAt: [anchor.x - right.x * OPENING_SHIFT * scale, LOOK_HEIGHT, anchor.z - right.z * OPENING_SHIFT * scale],
    };
  }
  const halfV = (VFOV_DEG / 2) * RAD;
  const half = Math.min(halfV, Math.atan(Math.tan(halfV) * aspect));
  const dist = (station.radius * CLEARING_MARGIN) / Math.tan(half);
  const pitch = CLEARING_PITCH_DEG * RAD;
  return {
    position: [
      station.center.x + station.from.x * dist * Math.cos(pitch),
      dist * Math.sin(pitch),
      station.center.z + station.from.z * dist * Math.cos(pitch),
    ],
    lookAt: [station.center.x, 0, station.center.z],
  };
}

function blendPolar(a: V3, b: V3, f: number): V3 {
  const ra = Math.hypot(a[0], a[2]);
  const rb = Math.hypot(b[0], b[2]);
  const aa = Math.atan2(a[2], a[0]);
  let delta = Math.atan2(b[2], b[0]) - aa;
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  const r = ra + (rb - ra) * f;
  const ang = aa + delta * f;
  return [Math.cos(ang) * r, a[1] + (b[1] - a[1]) * f, Math.sin(ang) * r];
}

const lerp3 = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

export function stationPose(t: number, stations: Station[], opts: { aspect: number; reducedMotion: boolean }): Pose {
  const aspect = Number.isFinite(opts.aspect) && opts.aspect > 0 ? opts.aspect : 1;
  const last = stations.length - 1;
  const clamped = clamp(t, 0, last);
  if (opts.reducedMotion || last === 0) {
    const k = Math.round(clamped);
    return poseAt(stations[k], k, k, aspect, true);
  }
  const k = Math.min(Math.floor(clamped), last - 1);
  const a = poseAt(stations[k], clamped, k, aspect, false);
  const b = poseAt(stations[k + 1], clamped, k + 1, aspect, false);
  const f = smooth(0.2, 0.8, clamped - k);
  if (f === 0) return a;
  if (f === 1) return b;
  return { position: blendPolar(a.position, b.position, f), lookAt: lerp3(a.lookAt, b.lookAt, f) };
}

const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export function directionOf(from: V3, to: V3): V3 {
  return normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
}

export function limitTurn(current: V3, target: V3, maxAngle: number): V3 {
  const b = normalize(target);
  if (!current.every(Number.isFinite)) return b;
  const a = normalize(current);
  const cos = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1);
  const angle = Math.acos(cos);
  if (angle <= maxAngle || angle < 1e-6) return b;
  if (angle > Math.PI - 1e-6) return leanDirection(a, maxAngle, 0);
  const sin = Math.sin(angle);
  const wa = Math.sin(angle - maxAngle) / sin;
  const wb = Math.sin(maxAngle) / sin;
  return normalize([a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]);
}

export function leanDirection(dir: V3, yaw: number, pitch: number): V3 {
  const d = normalize(dir);
  const azimuth = Math.atan2(d[0], -d[2]) + yaw;
  const elevation = clamp(Math.asin(clamp(d[1], -1, 1)) + pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  return [Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), -Math.cos(elevation) * Math.cos(azimuth)];
}

export function pointerLean(nx: number, ny: number): { yaw: number; pitch: number } {
  return { yaw: clamp(nx, -1, 1) * LEAN_YAW_DEG * RAD, pitch: -clamp(ny, -1, 1) * LEAN_PITCH_DEG * RAD };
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

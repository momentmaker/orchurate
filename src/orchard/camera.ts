import type { Station } from './spiral';

export type V3 = [number, number, number];

export interface Pose {
  position: V3;
  lookAt: V3;
}

export const CAMERA_DISTANCE = 18;
export const CAMERA_HEIGHT = 6;
export const LOOK_HEIGHT = 5.5;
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
export function clampTarget(target: number, count: number): number {
  return clamp(target, 0, Math.max(0, count - 1));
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

function poseAt(station: Station, aspect: number): Pose {
  const scale = distanceScaleFor(aspect);
  if (station.kind === 'tree') {
    return treePose(station.tree, station.outward, 0, scale);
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

export function stationPoses(stations: Station[], aspect: number): Pose[] {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  return stations.map((station) => poseAt(station, safe));
}

const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export function directionOf(from: V3, to: V3): V3 {
  return normalize([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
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

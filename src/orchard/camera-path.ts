import { LOOK_HEIGHT, stationPoses, type Pose, type V3 } from './camera';
import type { Station } from './spiral';

export const PATH_SAMPLES = 48;
export const LOOK_AHEAD = 6;
const GAZE_REACH = 10;

export interface CameraPath {
  stationCount: number;
  positionAt(t: number): V3;
  poseAt(t: number, lookAhead?: boolean): Pose;
  walking(t: number): boolean;
  segmentLength(k: number): number;
}

interface Segment {
  samples: V3[];
  arc: number[];
  length: number;
  eased: boolean;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * u);
const distance = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const normalize = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const reflect = (p: V3, q: V3): V3 => [2 * p[0] - q[0], 2 * p[1] - q[1], 2 * p[2] - q[2]];
const knot = (a: V3, b: V3, t: number): number => t + Math.max(1e-4, Math.sqrt(distance(a, b)));
const between = (a: V3, b: V3, t0: number, t1: number, t: number): V3 => lerp(a, b, (t - t0) / (t1 - t0));

function centripetal(p0: V3, p1: V3, p2: V3, p3: V3, u: number): V3 {
  const t0 = 0;
  const t1 = knot(p0, p1, t0);
  const t2 = knot(p1, p2, t1);
  const t3 = knot(p2, p3, t2);
  const t = t1 + (t2 - t1) * u;
  const a1 = between(p0, p1, t0, t1, t);
  const a2 = between(p1, p2, t1, t2, t);
  const a3 = between(p2, p3, t2, t3, t);
  const b1 = between(a1, a2, t0, t2, t);
  const b2 = between(a2, a3, t1, t3, t);
  return between(b1, b2, t1, t2, t);
}

export function createCameraPath(stations: Station[], aspect: number): CameraPath {
  const poses = stationPoses(stations, aspect);
  const points = poses.map((p) => p.position);
  const n = points.length;
  const at = (i: number): V3 => {
    if (i < 0) return reflect(points[0], points[Math.min(1, n - 1)]);
    if (i >= n) return reflect(points[n - 1], points[Math.max(0, n - 2)]);
    return points[i];
  };
  const segments: Segment[] = Array.from({ length: Math.max(0, n - 1) }, (_, k) => {
    const samples: V3[] = [];
    const arc: number[] = [];
    for (let s = 0; s <= PATH_SAMPLES; s++) {
      const p = centripetal(at(k - 1), at(k), at(k + 1), at(k + 2), s / PATH_SAMPLES);
      arc.push(s === 0 ? 0 : arc[s - 1] + distance(samples[s - 1], p));
      samples.push(p);
    }
    return { samples, arc, length: arc[PATH_SAMPLES], eased: stations[k + 1]?.kind === 'clearing' };
  });

  const locate = (t: number): { k: number; u: number } => {
    const clamped = Number.isFinite(t) ? clamp(t, 0, Math.max(0, n - 1)) : 0;
    const k = Math.min(Math.floor(clamped), Math.max(0, n - 2));
    return { k, u: clamped - k };
  };

  const positionAt = (t: number): V3 => {
    if (n < 2) return points[0] ?? [0, 0, 0];
    const { k, u } = locate(t);
    const seg = segments[k];
    const target = (seg.eased ? easeInOut(u) : u) * seg.length;
    let lo = 0;
    let hi = PATH_SAMPLES;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (seg.arc[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = seg.arc[hi] - seg.arc[lo];
    return lerp(seg.samples[lo], seg.samples[hi], span > 0 ? (target - seg.arc[lo]) / span : 0);
  };

  const walking = (t: number): boolean => {
    if (n < 2) return false;
    const { k } = locate(t);
    return stations[k].kind === 'tree' && stations[k + 1].kind === 'tree';
  };

  const poseAt = (t: number, lookAhead = true): Pose => {
    if (n < 2) return poses[0] ?? { position: [0, 0, 0], lookAt: [0, 0, -1] };
    const { k, u } = locate(t);
    const position = positionAt(t);
    const base = lerp(poses[k].lookAt, poses[k + 1].lookAt, smoothstep(0, 1, u));
    let dir = normalize([base[0] - position[0], base[1] - position[1], base[2] - position[2]]);
    if (lookAhead && walking(t)) {
      const ahead = positionAt(k + u + LOOK_AHEAD / Math.max(segments[k].length, 1e-3));
      const reach = Math.hypot(ahead[0] - position[0], ahead[2] - position[2]);
      if (reach > 1e-3) {
        const aheadDir = normalize([ahead[0] - position[0], LOOK_HEIGHT - position[1], ahead[2] - position[2]]);
        const w = smoothstep(0.45, 0.1, Math.abs(k + u - Math.round(k + u)));
        dir = normalize(lerp(aheadDir, dir, w));
      }
    }
    return { position, lookAt: [position[0] + dir[0] * GAZE_REACH, position[1] + dir[1] * GAZE_REACH, position[2] + dir[2] * GAZE_REACH] };
  };

  return {
    stationCount: n,
    positionAt,
    poseAt,
    walking,
    segmentLength: (k: number): number => segments[k]?.length ?? 0,
  };
}

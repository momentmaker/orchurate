import type { V3 } from './camera';
import type { XZ } from './spiral';

export const GLOW_AHEAD = 14;
export const GLOW_BOOST = 1.2;
const GLOW_RAMP = 2;
const GLOW_FADE = 5;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function pathAlongs(path: XZ[]): number[] {
  const out: number[] = [];
  path.forEach((p, i) => out.push(i === 0 ? 0 : out[i - 1] + Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z)));
  return out;
}

export function stationAlongs(points: V3[], path: XZ[], alongs: number[]): number[] {
  let floor = 0;
  return points.map((point) => {
    let best = 0;
    let bestD = Number.POSITIVE_INFINITY;
    path.forEach((p, i) => {
      const d = Math.hypot(p.x - point[0], p.z - point[2]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    floor = Math.max(floor, alongs[best] ?? 0);
    return floor;
  });
}

export function walkerAlong(t: number, stations: number[]): number {
  if (stations.length === 0) return 0;
  const clamped = Math.min(stations.length - 1, Math.max(0, Number.isFinite(t) ? t : 0));
  const k = Math.min(Math.floor(clamped), stations.length - 2);
  if (k < 0) return stations[0];
  return stations[k] + (stations[k + 1] - stations[k]) * (clamped - k);
}

export function glowAt(along: number, walker: number): number {
  const d = along - walker;
  return smoothstep(0, GLOW_RAMP, d) * smoothstep(GLOW_AHEAD, GLOW_AHEAD - GLOW_FADE, d);
}

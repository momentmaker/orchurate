import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { createCameraPath } from '../../../src/orchard/camera-path';
import { GLOW_AHEAD, glowAt, pathAlongs, stationAlongs, walkerAlong } from '../../../src/orchard/path-glow';
import { layoutSpiral } from '../../../src/orchard/spiral';

const project = (id: string, t: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t, m: 'init' },
});
const layout = layoutSpiral(['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => project(id, 1000 + i)));
const camera = createCameraPath(layout.stations, 1.6);
const alongs = pathAlongs(layout.path);
const stations = stationAlongs(layout.stations.map((_, k) => camera.positionAt(k)), layout.path, alongs);

describe('garden path glow', () => {
  it('measures distance along the trail from its first point', () => {
    // #then
    expect(alongs[0]).toBe(0);
    expect(alongs.every((a, i) => i === 0 || a > alongs[i - 1])).toBe(true);
  });

  it('places every station further along the trail than the one before', () => {
    // #then
    expect(stations.every((a, i) => i === 0 || a >= stations[i - 1])).toBe(true);
    expect(stations.at(-1)).toBeGreaterThan(stations[0]);
  });

  it('moves the walker smoothly between stations', () => {
    // #then
    expect(walkerAlong(2.5, stations)).toBeCloseTo((stations[2] + stations[3]) / 2);
    expect(walkerAlong(-1, stations)).toBe(stations[0]);
    expect(walkerAlong(99, stations)).toBe(stations.at(-1));
  });

  it('lights the stretch just ahead of the walker and nothing behind or far ahead', () => {
    // #then
    expect(glowAt(100 + GLOW_AHEAD / 2, 100)).toBeGreaterThan(0.9);
    expect(glowAt(95, 100)).toBe(0);
    expect(glowAt(100 + GLOW_AHEAD + 1, 100)).toBe(0);
  });
});

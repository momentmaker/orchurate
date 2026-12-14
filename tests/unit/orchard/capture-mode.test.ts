import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { layoutSpiral } from '../../../src/orchard/spiral';
import { captureFraming, captureTime, HOME_FILL, HOME_PITCH_DEG, homePose, projectHome } from '../../../src/orchard/capture-mode';

const project = (id: string, hasDetail: boolean) => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app' as const, zone: 'grove' as const, links: [] }),
  hasDetail,
});
const overview: Overview = { generatedAt: '', charset: [], projects: [project('a', true), project('b', false), project('c', true)], anomaly: null, guestbook: [] };

describe('capture mode', () => {
  it('always captures at 22:00 on the same day', () => {
    // #when
    const t = captureTime(new Date(2026, 11, 13, 9, 30));

    // #then
    expect([t.getFullYear(), t.getMonth(), t.getDate(), t.getHours(), t.getMinutes()]).toEqual([2026, 11, 13, 22, 0]);
  });

  it('frames a project at its walk station and waits for its detail', () => {
    // #when
    const framing = captureFraming('c', overview);

    // #then
    expect(framing).toEqual({ station: 3, needsDetail: true, projectIndex: 2 });
    expect(captureFraming('b', overview).needsDetail).toBe(false);
  });

  it('frames the whole spiral from the clearing for home and unknown ids', () => {
    // #when
    const home = captureFraming('home', overview);

    // #then
    expect(home).toEqual({ station: 4, needsDetail: false, projectIndex: null });
    expect(captureFraming('nope', overview).projectIndex).toBeNull();
  });

  it('looks down at a shallow pitch so trees read as trees', () => {
    // #when
    const pose = homePose(overview, 1200 / 630);

    // #then
    const dx = pose.position[0] - pose.lookAt[0];
    const dz = pose.position[2] - pose.lookAt[2];
    const pitch = (Math.atan2(pose.position[1] - pose.lookAt[1], Math.hypot(dx, dz)) * 180) / Math.PI;
    expect(pitch).toBeCloseTo(HOME_PITCH_DEG, 5);
    expect(HOME_PITCH_DEG).toBeGreaterThanOrEqual(35);
    expect(HOME_PITCH_DEG).toBeLessThanOrEqual(50);
  });

  it('keeps every tree inside the frame', () => {
    // #given
    const aspect = 1200 / 630;
    const pose = homePose(overview, aspect);

    // #when
    const shown = layoutSpiral(overview.projects).positions.map((p) => projectHome(pose, [p.x, 0, p.z], aspect));

    // #then
    expect(shown.every(({ x, y }) => Math.abs(x) <= HOME_FILL + 1e-6 && Math.abs(y) <= HOME_FILL + 1e-6)).toBe(true);
  });

  it('fills the frame: the farthest tree reaches the fill limit', () => {
    // #given
    const aspect = 1200 / 630;
    const pose = homePose(overview, aspect);

    // #when
    const reach = Math.max(...layoutSpiral(overview.projects).positions.flatMap((p) => {
      const base = projectHome(pose, [p.x, 0, p.z], aspect);
      const top = projectHome(pose, [p.x, 7, p.z], aspect);
      return [Math.abs(base.x), Math.abs(base.y), Math.abs(top.x), Math.abs(top.y)];
    }));

    // #then
    expect(reach).toBeGreaterThan(HOME_FILL - 0.01);
  });

  it('pulls the home view back on a narrower frame', () => {
    // #then
    expect(homePose(overview, 0.5).position[1]).toBeGreaterThan(homePose(overview, 2).position[1]);
  });
});

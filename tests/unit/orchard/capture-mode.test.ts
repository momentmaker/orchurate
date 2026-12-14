import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { captureFraming, captureTime, homePose } from '../../../src/orchard/capture-mode';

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

  it('looks down on the whole spiral from above for home', () => {
    // #when
    const pose = homePose(overview, 1200 / 630);

    // #then
    expect(pose.position[1]).toBeGreaterThan(40);
    expect(pose.lookAt[1]).toBe(0);
    expect(pose.position.every(Number.isFinite)).toBe(true);
  });

  it('pulls the home view back on a narrower frame', () => {
    // #then
    expect(homePose(overview, 0.5).position[1]).toBeGreaterThan(homePose(overview, 2).position[1]);
  });
});

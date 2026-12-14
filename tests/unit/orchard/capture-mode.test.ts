import { describe, expect, it } from 'vitest';
import type { Overview } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { captureFraming, captureTime, HOME_DISTANCE_SCALE } from '../../../src/orchard/capture-mode';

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

  it('frames a project close up and waits for its detail', () => {
    expect(captureFraming('c', overview)).toEqual({ index: 2, distanceScale: 1, needsDetail: true, projectIndex: 2 });
    expect(captureFraming('b', overview).needsDetail).toBe(false);
  });

  it('frames the whole orchard for home and unknown ids', () => {
    expect(captureFraming('home', overview)).toEqual({ index: 1, distanceScale: HOME_DISTANCE_SCALE, needsDetail: false, projectIndex: null });
    expect(captureFraming('nope', overview).projectIndex).toBeNull();
  });
});

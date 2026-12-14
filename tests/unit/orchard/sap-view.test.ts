import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import { seeded } from '../../../src/lib/prng';
import { firstDelaySeconds } from '../../../src/orchard/sap';
import { createSapView } from '../../../src/orchard/sap-view';
import { createTreeView } from '../../../src/orchard/tree-view';
import { fakeViewContext } from './fake-view-context';

const STEP = 0.05;
const LIMIT = 12;

function viewFor(id: string) {
  const project = seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] });
  return createTreeView(project, project.glyphs, [{ t: 1, m: 'fix', a: 5, d: 0, f: [] }], fakeViewContext());
}

function firstPulseAt(fresh: Set<string>): number {
  const sap = createSapView(new THREE.Scene(), fakeViewContext(), { fresh });
  const views = [viewFor('apple')];
  for (let now = 0; now < LIMIT; now += STEP) {
    sap.update(now, STEP, views, new Set([0]));
    if (sap.activeCount() > 0) return now;
  }
  throw new Error('no pulse started');
}

describe('the fresh flag in the sap view', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('starts a freshly tended tree pulsing sooner than a quiet one with the same rhythm', () => {
    // #given
    const draw = seeded('apple', 'sap');
    const expectedFresh = firstDelaySeconds(draw, true);
    const expectedQuiet = firstDelaySeconds(seeded('apple', 'sap'), false);

    // #when
    const fresh = firstPulseAt(new Set(['apple']));
    const quiet = firstPulseAt(new Set());

    // #then
    expect(fresh).toBeGreaterThanOrEqual(expectedFresh);
    expect(fresh).toBeLessThan(expectedFresh + STEP * 2);
    expect(quiet).toBeGreaterThanOrEqual(expectedQuiet);
    expect(quiet).toBeLessThan(expectedQuiet + STEP * 2);
    expect(fresh).toBeLessThan(quiet);
  });
});

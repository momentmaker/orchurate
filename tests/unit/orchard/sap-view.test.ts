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

describe('the pulse limit in the sap view', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const busiest = (maxActive?: number): number => {
    const ids = ['apple', 'pear', 'plum', 'quince', 'cherry'];
    const fresh = new Set(ids);
    const sap = createSapView(new THREE.Scene(), fakeViewContext(), { fresh, maxActive });
    const views = ids.map(viewFor);
    const visible = new Set(views.map((_, i) => i));
    let most = 0;
    for (let now = 0; now < 60; now += STEP) {
      sap.update(now, STEP, views, visible);
      most = Math.max(most, sap.activeCount());
    }
    return most;
  };

  it('pulses several trees at once when nothing limits it', () => {
    // #when
    const most = busiest();

    // #then
    expect(most).toBeGreaterThan(2);
  });

  it('never pulses more trees at once than its limit', () => {
    // #when
    const most = busiest(2);

    // #then
    expect(most).toBe(2);
  });
});

describe('a falling leaf', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('drops in the color of its tree', () => {
    // #given
    const scene = new THREE.Scene();
    const sap = createSapView(scene, fakeViewContext());
    const project = seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone: 'grove', links: [] });
    const view = createTreeView(project, project.glyphs, [], fakeViewContext(), { color: 0x937aff });

    // #when
    sap.spawnLeaf(view, 0);

    // #then
    const pool = scene.children.find((c) => c instanceof THREE.Points && (c as THREE.Points).geometry.getAttribute('aColor')) as THREE.Points;
    const color = pool.geometry.getAttribute('aColor');
    const want = new THREE.Color(0x937aff);
    expect([color.getX(0), color.getY(0), color.getZ(0)].map((v) => v.toFixed(5))).toEqual([want.r, want.g, want.b].map((v) => v.toFixed(5)));
  });
});

describe('the leaf pool', () => {
  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends leaf colors to the GPU only when a leaf spawns, not every frame', () => {
    // #given
    const scene = new THREE.Scene();
    const sap = createSapView(scene, fakeViewContext());
    const project = seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone: 'grove', links: [] });
    sap.spawnLeaf(createTreeView(project, project.glyphs, [], fakeViewContext(), { color: 0x937aff }), 0);
    const pool = scene.children.find((c) => c instanceof THREE.Points && (c as THREE.Points).geometry.getAttribute('aColor')) as THREE.Points;
    const before = (pool.geometry.getAttribute('aColor') as THREE.BufferAttribute).version;

    // #when
    for (let i = 0; i < 5; i++) sap.update(i * 0.05, 0.05, [], new Set());

    // #then
    expect((pool.geometry.getAttribute('aColor') as THREE.BufferAttribute).version).toBe(before);
  });
});

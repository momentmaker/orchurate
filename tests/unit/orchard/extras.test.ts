import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { attachExtras } from '../../../src/orchard/extras';
import { MARKERS_LAYER } from '../../../src/orchard/markers-view';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { layoutSpiral } from '../../../src/orchard/spiral';
import { fakeViewContext } from './fake-view-context';

const projects: OverviewProject[] = [0, 1].map((i) => ({
  ...seedlingOverview({ id: `p${i}`, name: `p${i}`, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t: Date.UTC(2026, i, 10) / 1000, m: 'init' },
}));

function attach(capture: boolean): THREE.Scene {
  const scene = new THREE.Scene();
  const handle = {
    scene,
    ctx: fakeViewContext(),
    isPhone: false,
    reducedMotion: true,
    layout: layoutSpiral(projects),
    overview: { projects, guestbook: [] },
    requestRender: () => undefined,
    onBeforeRender: () => undefined,
    onFrame: () => undefined,
    density: () => 1,
  } as unknown as OrchardHandle;
  attachExtras(handle, { now: () => new Date(2026, 5, 1, 22), capture });
  return scene;
}

describe('attachExtras in capture mode', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { body: { dataset: {} }, getElementById: () => null });
    vi.stubGlobal('window', { setInterval: () => 0 });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('hides the month markers for a share image', () => {
    // #then
    expect(attach(true).getObjectByName(MARKERS_LAYER)?.visible).toBe(false);
  });
});

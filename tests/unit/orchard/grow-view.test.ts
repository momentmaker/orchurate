import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { NOT_GROWING } from '../../../src/orchard/growth';
import { createSeasonView } from '../../../src/orchard/season-view';
import { createGrowController, prepareGrowth } from '../../../src/orchard/grow-view';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { createTreeView } from '../../../src/orchard/tree-view';
import { fakeViewContext } from './fake-view-context';

const DAY = 86_400;
const NOW = new Date('2026-12-14T00:00:00Z');
const STILL_MS = 1200;

const project = (id: string, plantedDaysAgo: number): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t: NOW.getTime() / 1000 - plantedDaysAgo * DAY, m: 'init' },
});

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function setup(options: { loading?: Promise<void> } = {}) {
  const ctx = fakeViewContext();
  const projects = [project('old', 300), project('young', 40)];
  const views = projects.map((p) => createTreeView(p, p.glyphs, [], ctx));
  const sprouts: number[] = [];
  const gotoStation = vi.fn();
  const loadAllDetails = vi.fn(() => options.loading ?? Promise.resolve());
  const handle = {
    ctx,
    views,
    reducedMotion: true,
    overview: { projects },
    walk: { stationCount: 4 },
    renderer: { domElement: { classList: { remove: () => undefined, add: () => undefined }, offsetWidth: 0 } },
    gotoStation,
    loadAllDetails,
    requestRender: () => undefined,
  } as unknown as OrchardHandle;
  const body = { setAttribute: vi.fn(), removeAttribute: vi.fn() };
  const canvasContext = { createLinearGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined, fillStyle: '' };
  vi.stubGlobal('document', { body, createElement: () => ({ width: 0, height: 0, getContext: () => canvasContext }) });
  vi.stubGlobal('window', {
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    dispatchEvent: (e: Event) => {
      sprouts.push((e as CustomEvent<{ index: number }>).detail.index);
      return true;
    },
  });
  const status = { textContent: '' } as HTMLElement;
  const grow = createGrowController(handle, () => NOW, status);
  return { grow, ctx, views, sprouts, status, body, gotoStation };
}

describe('the grow controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('runs one replay chain when it is stopped and started again during the detail load', async () => {
    // #given
    const loading = deferred();
    const { grow, sprouts } = setup({ loading: loading.promise });
    const first = grow.start();
    grow.stop();
    const second = grow.start();

    // #when
    loading.resolve();
    await Promise.all([first, second]);
    await vi.advanceTimersByTimeAsync(STILL_MS * 8);

    // #then
    expect([...sprouts].sort()).toEqual([0, 1]);
    expect(grow.running()).toBe(false);
  });

  it('does nothing once the visitor has stopped it during the load', async () => {
    // #given
    const loading = deferred();
    const { grow, ctx, status } = setup({ loading: loading.promise });
    const started = grow.start();

    // #when
    grow.stop();
    loading.resolve();
    await started;
    await vi.advanceTimersByTimeAsync(STILL_MS * 8);

    // #then
    expect(ctx.uGrow.value).toBe(NOT_GROWING);
    expect(status.textContent).toBe('');
    expect(grow.running()).toBe(false);
  });

  it('restores the uniform, the hidden layers and the status when the replay ends', async () => {
    // #given
    const { grow, ctx, views, status } = setup();
    const extra = new THREE.Points();
    views[0].group.add(extra);

    // #when
    const started = grow.start();
    await started;
    const duringReplay = extra.visible;
    await vi.advanceTimersByTimeAsync(STILL_MS * 8);

    // #then
    expect(duringReplay).toBe(false);
    expect(extra.visible).toBe(true);
    expect(ctx.uGrow.value).toBe(NOT_GROWING);
    expect(status.textContent).toBe('');
    expect(grow.running()).toBe(false);
  });

  it('keeps a season layer built before the replay out of sight until the replay ends', async () => {
    // #given
    const { grow, ctx, views } = setup();
    const seasons = createSeasonView(new THREE.Scene(), ctx);
    seasons.apply(new Date(2026, 3, 15, 12), views);
    const layer = views[0].group.children.find((c) => c !== views[0].points && c !== views[0].branches) as THREE.Points;

    // #when
    await grow.start();
    const duringReplay = layer.visible;
    await vi.advanceTimersByTimeAsync(STILL_MS * 8);

    // #then
    expect(duringReplay).toBe(false);
    expect(layer.visible).toBe(true);
  });
});

describe('prepareGrowth', () => {
  it('adopts a tree replaced mid-intro so it follows the grow clock', () => {
    // #given
    const ctx = fakeViewContext();
    const projects = [project('old', 300)];
    const handle = { views: projects.map((p) => createTreeView(p, p.glyphs, [], ctx)), overview: { projects } } as unknown as OrchardHandle;
    const growth = prepareGrowth(handle, () => NOW);
    const fresh = createTreeView(projects[0], projects[0].glyphs, [], ctx);

    // #when
    growth.adopt(fresh, 0);

    // #then
    const births = fresh.points.geometry.getAttribute('aBirth').array as Float32Array;
    expect(Math.min(...births)).toBeGreaterThan(0);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOT_GROWING } from '../../../src/orchard/growth';
import { INTRO_KEY } from '../../../src/orchard/intro';
import { playIntro } from '../../../src/orchard/intro-view';
import type { OrchardHandle } from '../../../src/orchard/scene';

function setup() {
  const store = new Map<string, string>();
  const frames: Array<(t: number) => void> = [];
  const attrs = new Set<string>();
  vi.stubGlobal('window', { sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
  vi.stubGlobal('document', {
    body: { setAttribute: (n: string) => attrs.add(n), removeAttribute: (n: string) => attrs.delete(n) },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  const handle = {
    ctx: { uGrow: { value: NOT_GROWING } },
    views: [],
    overview: { projects: [] },
    reducedMotion: false,
    onViewReplaced: () => undefined,
    requestRender: () => undefined,
  } as unknown as OrchardHandle;
  const frame = (t: number): void => frames.shift()?.(t);
  return { store, attrs, handle, frame };
}

describe('the grow-in in a tab nobody is looking at', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is not spent before its first frame is drawn', () => {
    // #given
    const { store, handle } = setup();

    // #when
    playIntro(handle, () => new Date('2026-12-15T00:00:00Z'), true);

    // #then
    expect(store.has(INTRO_KEY)).toBe(false);
  });

  it('still grows from bare ground when its first frame comes a minute late', () => {
    // #given
    const { attrs, handle, frame } = setup();
    playIntro(handle, () => new Date('2026-12-15T00:00:00Z'), true);

    // #when
    frame(60_000);

    // #then
    expect(attrs.has('data-intro')).toBe(true);
  });

  it('is remembered for the session once its first frame is drawn', () => {
    // #given
    const { store, handle, frame } = setup();
    playIntro(handle, () => new Date('2026-12-15T00:00:00Z'), true);

    // #when
    frame(60_000);

    // #then
    expect(store.get(INTRO_KEY)).toBe('1');
  });
});

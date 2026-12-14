import { describe, expect, it } from 'vitest';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { STROLL_DWELL_MS, initStroll, strollNext } from '../../../src/ui/stroll';

describe('strollNext', () => {
  it('walks to the next station', () => {
    // #then
    expect(strollNext(0, 5)).toEqual({ station: 1, loop: false });
    expect(strollNext(3, 5)).toEqual({ station: 4, loop: false });
  });

  it('loops from the clearing back to the opening', () => {
    // #then
    expect(strollNext(4, 5)).toEqual({ station: 0, loop: true });
  });
});

describe('STROLL_DWELL_MS', () => {
  it('lingers longest in the clearing', () => {
    // #then
    expect(STROLL_DWELL_MS).toEqual({ opening: 4000, tree: 6000, clearing: 12000 });
  });
});

type Listener = (e: Event) => void;

function createStrollHarness() {
  const sentinels = { granted: 0, released: 0 };
  const docListeners = new Map<string, Listener[]>();
  const buttonListeners = new Map<string, Listener[]>();
  const add = (map: Map<string, Listener[]>) => (name: string, fn: Listener): void => {
    map.set(name, [...(map.get(name) ?? []), fn]);
  };
  const button = {
    setAttribute: (): void => undefined,
    addEventListener: add(buttonListeners),
    contains: (): boolean => false,
  };
  const doc = {
    hidden: false,
    getElementById: (): typeof button => button,
    addEventListener: add(docListeners),
    body: { toggleAttribute: (): boolean => false },
    querySelector: (): null => null,
  };
  const win = {
    navigator: {
      wakeLock: {
        request: async (): Promise<{ release(): Promise<void> }> => {
          sentinels.granted += 1;
          return { release: async (): Promise<void> => void (sentinels.released += 1) };
        },
      },
    },
    setTimeout: (): number => 1,
    clearTimeout: (): void => undefined,
    addEventListener: (): void => undefined,
  };
  const handle = {
    currentStation: () => ({ station: 0 }),
    walk: { stationCount: 5 },
    gotoStation: (): void => undefined,
    renderer: { domElement: { classList: { add: (): void => undefined, remove: (): void => undefined }, offsetWidth: 0 } },
  };
  initStroll(handle as unknown as OrchardHandle, doc as unknown as Document, win as unknown as Window);
  const fire = (map: Map<string, Listener[]>, name: string): void => (map.get(name) ?? []).forEach((fn) => fn(new Event(name)));
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    sentinels,
    click: (): void => fire(buttonListeners, 'click'),
    setHidden: (hidden: boolean): void => {
      doc.hidden = hidden;
      fire(docListeners, 'visibilitychange');
    },
    settle,
  };
}

describe('Stroll wake lock', () => {
  it('requests the lock once when Stroll starts', async () => {
    // #given
    const h = createStrollHarness();

    // #when
    h.click();
    await h.settle();

    // #then
    expect(h.sentinels.granted).toBe(1);
  });

  it('requests the lock again when the tab becomes visible', async () => {
    // #given
    const h = createStrollHarness();
    h.click();
    await h.settle();

    // #when
    h.setHidden(true);
    h.setHidden(false);
    await h.settle();

    // #then
    expect(h.sentinels.granted).toBe(2);
  });

  it('releases every granted sentinel when Stroll stops', async () => {
    // #given
    const h = createStrollHarness();
    h.click();
    await h.settle();
    h.setHidden(true);
    h.setHidden(false);
    await h.settle();

    // #when
    h.click();
    await h.settle();

    // #then
    expect(h.sentinels.released).toBe(h.sentinels.granted);
  });
});

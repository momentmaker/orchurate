import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { STROLL_ARRIVAL_GRACE_MS, STROLL_DWELL_MS, initStroll, keyStopsStroll, strollNext } from '../../../src/ui/stroll';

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

describe('keyStopsStroll', () => {
  const key = (k: string, mods: Partial<{ altKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) => ({
    key: k, altKey: false, ctrlKey: false, metaKey: false, ...mods,
  });

  it('lets modifier-only keys and Tab through', () => {
    // #then
    for (const k of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab']) expect(keyStopsStroll(key(k))).toBe(false);
  });

  it('lets shortcuts through', () => {
    // #then
    expect(keyStopsStroll(key('r', { metaKey: true }))).toBe(false);
    expect(keyStopsStroll(key('l', { ctrlKey: true }))).toBe(false);
    expect(keyStopsStroll(key('ArrowLeft', { altKey: true }))).toBe(false);
  });

  it('stops on every other key', () => {
    // #then
    for (const k of ['ArrowRight', 'Escape', 'a', 'Enter', ' ']) expect(keyStopsStroll(key(k))).toBe(true);
  });
});

type Listener = (e: Event) => void;

const realSetTimeout = setTimeout;

interface HarnessOptions {
  wakeLock?: () => Promise<{ release(): Promise<void> }>;
}

function createStrollHarness(options: HarnessOptions = {}) {
  const sentinels = { granted: 0, released: 0 };
  const pressed: string[] = [];
  const gotos: number[] = [];
  const docListeners = new Map<string, Listener[]>();
  const winListeners = new Map<string, Listener[]>();
  const buttonListeners = new Map<string, Listener[]>();
  const add = (map: Map<string, Listener[]>) => (name: string, fn: Listener): void => {
    map.set(name, [...(map.get(name) ?? []), fn]);
  };
  const button = {
    setAttribute: (name: string, value: string): void => {
      if (name === 'aria-pressed') pressed.push(value);
    },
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
  const grant = async (): Promise<{ release(): Promise<void> }> => {
    sentinels.granted += 1;
    return { release: async (): Promise<void> => void (sentinels.released += 1) };
  };
  const win = {
    navigator: { wakeLock: { request: options.wakeLock ?? grant } },
    setTimeout: (fn: () => void, ms: number): number => setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id: number): void => clearTimeout(id),
    addEventListener: add(winListeners),
  };
  let current = 0;
  const handle = {
    currentStation: () => ({ station: current }),
    walk: { stationCount: 5 },
    gotoStation: (station: number): void => void gotos.push(station),
    renderer: { domElement: { classList: { add: (): void => undefined, remove: (): void => undefined }, offsetWidth: 0 } },
  };
  initStroll(handle as unknown as OrchardHandle, doc as unknown as Document, win as unknown as Window);
  const fire = (map: Map<string, Listener[]>, event: Event): void => (map.get(event.type) ?? []).forEach((fn) => fn(event));
  return {
    sentinels,
    pressed,
    gotos,
    click: (): void => fire(buttonListeners, new Event('click')),
    press: (key: string, mods: Record<string, boolean> = {}): void =>
      fire(docListeners, Object.assign(new Event('keydown'), { key, altKey: false, ctrlKey: false, metaKey: false, ...mods })),
    arriveAt: (station: number): void => {
      current = station;
      fire(winListeners, Object.assign(new Event('orchard:station'), { detail: { station } }));
    },
    setHidden: (hidden: boolean): void => {
      doc.hidden = hidden;
      fire(docListeners, new Event('visibilitychange'));
    },
    settle: (): Promise<void> => new Promise((resolve) => realSetTimeout(resolve, 0)),
  };
}

const isOn = (h: ReturnType<typeof createStrollHarness>): boolean => h.pressed.at(-1) === 'true';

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

  it('releases the lock a pending request resolves to when Stroll was stopped meanwhile', async () => {
    // #given
    let grantLater: () => void = () => undefined;
    let released = 0;
    const h = createStrollHarness({
      wakeLock: () =>
        new Promise((resolve) => {
          grantLater = () => resolve({ release: async (): Promise<void> => void (released += 1) });
        }),
    });
    h.click();
    h.click();

    // #when
    grantLater();
    await h.settle();

    // #then
    expect(released).toBe(1);
  });
});

describe('initStroll', () => {
  afterEach(() => vi.useRealTimers());

  it('reports pressed on start and not pressed on the second click', () => {
    // #given
    const h = createStrollHarness();

    // #when
    h.click();
    h.click();

    // #then
    expect(h.pressed).toEqual(['false', 'true', 'false']);
  });

  it('keeps running through Shift and Meta+Tab', () => {
    // #given
    const h = createStrollHarness();
    h.click();

    // #when
    h.press('Shift');
    h.press('Tab', { metaKey: true });

    // #then
    expect(isOn(h)).toBe(true);
  });

  it('stops on an arrow key', () => {
    // #given
    const h = createStrollHarness();
    h.click();

    // #when
    h.press('ArrowRight');

    // #then
    expect(isOn(h)).toBe(false);
  });

  it('stops on Escape', () => {
    // #given
    const h = createStrollHarness();
    h.click();

    // #when
    h.press('Escape');

    // #then
    expect(isOn(h)).toBe(false);
  });

  it('starts the dwell when the travel arrives, not when it begins', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);
    expect(h.gotos).toEqual([1]);

    // #when
    vi.advanceTimersByTime(STROLL_ARRIVAL_GRACE_MS - 1);
    const gotosBeforeArrival = [...h.gotos];
    h.arriveAt(1);
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree - 1);
    const gotosJustBeforeDwellEnds = [...h.gotos];
    vi.advanceTimersByTime(1);

    // #then
    expect(gotosBeforeArrival).toEqual([1]);
    expect(gotosJustBeforeDwellEnds).toEqual([1]);
    expect(h.gotos).toEqual([1, 2]);
  });

  it('ignores an arrival at a station it is not travelling to', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    h.arriveAt(3);
    vi.advanceTimersByTime(STROLL_ARRIVAL_GRACE_MS - 1);

    // #then
    expect(h.gotos).toEqual([1]);
  });

  it('runs one dwell chain after an early arrival, a stop and a quick restart', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);
    vi.advanceTimersByTime(100);
    h.arriveAt(1);
    vi.advanceTimersByTime(100);
    h.click();
    h.click();
    vi.advanceTimersByTime(STROLL_ARRIVAL_GRACE_MS);
    h.click();
    h.click();
    const before = h.gotos.length;

    // #when
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree);

    // #then
    expect(h.gotos.length - before).toBe(1);
  });

  it('starts the dwell anyway when the arrival never comes', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    vi.advanceTimersByTime(STROLL_ARRIVAL_GRACE_MS + STROLL_DWELL_MS.tree);

    // #then
    expect(h.gotos).toEqual([1, 1]);
  });

  it('picks up again from the current station when the tab becomes visible', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    h.setHidden(true);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening * 3);
    expect(h.gotos).toEqual([]);

    // #when
    h.setHidden(false);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #then
    expect(h.gotos).toEqual([1]);
  });
});

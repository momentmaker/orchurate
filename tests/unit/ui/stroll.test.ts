import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { STROLL_DWELL_MS, STROLL_WALK_MS, initStroll, strollNext } from '../../../src/ui/stroll';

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

const realSetTimeout = setTimeout;

interface HarnessOptions {
  wakeLock?: () => Promise<{ release(): Promise<void> }>;
}

function createStrollHarness(options: HarnessOptions = {}) {
  const sentinels = { granted: 0, released: 0 };
  const pressed: string[] = [];
  const gotos: number[] = [];
  const walks: Array<{ station: number; ms: number; land(arrived: boolean): void }> = [];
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
    walkTo: (station: number, ms: number): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        walks.push({
          station,
          ms,
          land: (arrived: boolean): void => {
            if (arrived) current = station;
            resolve(arrived);
          },
        });
      }),
    renderer: { domElement: { classList: { add: (): void => undefined, remove: (): void => undefined }, offsetWidth: 0 } },
  };
  initStroll(handle as unknown as OrchardHandle, doc as unknown as Document, win as unknown as Window);
  const fire = (map: Map<string, Listener[]>, event: Event): void => (map.get(event.type) ?? []).forEach((fn) => fn(event));
  return {
    sentinels,
    pressed,
    gotos,
    walks,
    setStation: (station: number): void => {
      current = station;
    },
    click: (): void => fire(buttonListeners, new Event('click')),
    press: (key: string, mods: Record<string, boolean> = {}): void =>
      fire(docListeners, Object.assign(new Event('keydown'), { key, altKey: false, ctrlKey: false, metaKey: false, ...mods })),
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

  it('walks to the next tree at strolling pace after the opening dwell', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();

    // #when
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #then
    expect(h.walks.map((w) => [w.station, w.ms])).toEqual([[1, STROLL_WALK_MS]]);
  });

  it('starts the dwell when the walk lands, not when it begins', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    vi.advanceTimersByTime(STROLL_WALK_MS);
    const beforeLanding = h.walks.length;
    h.walks[0].land(true);
    await h.settle();
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree - 1);
    const justBeforeDwellEnds = h.walks.length;
    vi.advanceTimersByTime(1);

    // #then
    expect([beforeLanding, justBeforeDwellEnds, h.walks.length]).toEqual([1, 1, 2]);
    expect(h.walks[1].station).toBe(2);
  });

  it('stops when the walk is cut short', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #when
    h.walks[0].land(false);
    await h.settle();

    // #then
    expect(isOn(h)).toBe(false);
  });

  it('starts no second chain when a walk from before a stop and restart lands late', async () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);
    h.click();
    h.click();

    // #when
    h.walks[0].land(true);
    await h.settle();
    vi.advanceTimersByTime(STROLL_DWELL_MS.tree);

    // #then
    expect(h.walks.map((w) => w.station)).toEqual([1, 2]);
  });

  it('loops from the clearing to the opening in one jump and dwells there', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.setStation(4);
    h.click();

    // #when
    vi.advanceTimersByTime(STROLL_DWELL_MS.clearing);

    // #then
    expect(h.gotos).toEqual([0]);
    expect(h.walks).toHaveLength(0);
  });

  it('picks up again from the current station when the tab becomes visible', () => {
    // #given
    vi.useFakeTimers();
    const h = createStrollHarness();
    h.click();
    h.setHidden(true);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening * 3);
    expect(h.walks).toHaveLength(0);

    // #when
    h.setHidden(false);
    vi.advanceTimersByTime(STROLL_DWELL_MS.opening);

    // #then
    expect(h.walks.map((w) => w.station)).toEqual([1]);
  });
});

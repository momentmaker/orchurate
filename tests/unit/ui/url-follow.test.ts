import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrchardHandle } from '../../../src/orchard/scene';
import { walkFrom } from '../../../src/orchard/walk';
import { initUrlFollow, URL_DEBOUNCE_MS } from '../../../src/ui/url-follow';

type Listener = (e: Event) => void;

const IDS = ['kept', 'ehlo', 'pancakemaker'];
const WALK = walkFrom([2, 0, 1], 3);

interface HarnessOptions {
  url: string;
  station?: number;
  reported?: boolean;
  elementIds?: string[];
}

function createUrlHarness({ url, station = 0, reported = false, elementIds = [] }: HarnessOptions) {
  const parsed = new URL(url, 'https://orchurate.com');
  const location = { pathname: parsed.pathname, search: parsed.search, hash: parsed.hash };
  const writes: string[] = [];
  const winListeners = new Map<string, Listener[]>();
  const docListeners = new Map<string, Listener[]>();
  const add = (map: Map<string, Listener[]>) => (name: string, fn: Listener): void => {
    map.set(name, [...(map.get(name) ?? []), fn]);
  };
  const win = {
    location,
    history: {
      replaceState: (_state: unknown, _title: string, next: string): void => {
        writes.push(next);
        const u = new URL(next, `https://orchurate.com${location.pathname}`);
        Object.assign(location, { pathname: u.pathname, search: u.search, hash: u.hash });
      },
    },
    setTimeout: (fn: () => void, ms: number): number => setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id: number): void => clearTimeout(id),
    addEventListener: add(winListeners),
  };
  let dialogOpen = false;
  const doc = {
    querySelector: (): object | null => (dialogOpen ? {} : null),
    getElementById: (id: string): object | null => (elementIds.includes(id) ? {} : null),
    addEventListener: add(docListeners),
  };
  let current = station;
  let hasReported = reported;
  const handle = {
    overview: { projects: IDS.map((id) => ({ entry: { id } })) },
    walk: WALK,
    currentStation: () => ({ station: current }),
    stationReported: () => hasReported,
  };
  initUrlFollow(handle as unknown as OrchardHandle, win as unknown as Window, doc as unknown as Document);
  const fire = (map: Map<string, Listener[]>, event: Event): void => (map.get(event.type) ?? []).forEach((fn) => fn(event));
  return {
    writes,
    location,
    report: (next: number): void => {
      current = next;
      hasReported = true;
      fire(winListeners, Object.assign(new Event('orchard:station'), { detail: { station: next } }));
    },
    editHash: (hash: string): void => {
      location.hash = hash;
      fire(winListeners, new Event('hashchange'));
    },
    setDialogOpen: (open: boolean): void => {
      dialogOpen = open;
      if (!open) fire(docListeners, new Event('close'));
    },
    wait: (): void => void vi.advanceTimersByTime(URL_DEBOUNCE_MS + 1),
  };
}

describe('initUrlFollow', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps the query string when it writes a tree into the URL', () => {
    // #given
    const h = createUrlHarness({ url: '/?utm_source=feed' });

    // #when
    h.report(2);
    h.wait();

    // #then
    expect(h.writes).toEqual(['/?utm_source=feed#kept']);
  });

  it('keeps the query string when the walk returns to the opening', () => {
    // #given
    const h = createUrlHarness({ url: '/?utm_source=feed#kept', station: 2, reported: true });

    // #when
    h.report(0);
    h.wait();

    // #then
    expect(h.writes).toEqual(['/?utm_source=feed']);
  });

  it('writes nothing before the first station report, however long it takes', () => {
    // #given
    const h = createUrlHarness({ url: '/#kept' });

    // #when
    vi.advanceTimersByTime(URL_DEBOUNCE_MS * 10);

    // #then
    expect(h.writes).toEqual([]);
  });

  it('syncs once at start when the scene reported a station before it attached', () => {
    // #given
    const h = createUrlHarness({ url: '/?q=1#guestbook', station: 0, reported: true });

    // #when
    h.wait();

    // #then
    expect(h.writes).toEqual(['/?q=1']);
  });

  it('leaves a deep link alone when the walk lands on it', () => {
    // #given
    const h = createUrlHarness({ url: '/p/pancakemaker/?ref=x' });

    // #when
    h.report(1);
    h.wait();

    // #then
    expect(h.writes).toEqual([]);
  });

  it('replaces an unknown hash typed at the opening with the clean opening URL', () => {
    // #given
    const h = createUrlHarness({ url: '/?q=1', station: 0, reported: true });
    h.wait();

    // #when
    h.editHash('#nope');
    h.wait();

    // #then
    expect(h.writes).toEqual(['/?q=1']);
    expect(h.location.hash).toBe('');
  });

  it('leaves the skip link hash alone when it names an element on the page', () => {
    // #given
    const h = createUrlHarness({ url: '/', station: 0, reported: true, elementIds: ['project-list'] });
    h.wait();

    // #when
    h.editHash('#project-list');
    h.wait();

    // #then
    expect(h.writes).toEqual([]);
  });

  it.each(['#kept', '#clearing'])('schedules no write when the hash changes to %s, which names a station', (hash) => {
    // #given
    const h = createUrlHarness({ url: '/', station: 0, reported: true });
    h.wait();

    // #when
    h.editHash(hash);
    h.wait();

    // #then
    expect(h.writes).toEqual([]);
  });

  it('writes nothing when a panel closes on its project page', () => {
    // #given
    const h = createUrlHarness({ url: '/p/pancakemaker/#pancakemaker', station: 1, reported: true });
    h.wait();
    h.setDialogOpen(true);

    // #when
    h.setDialogOpen(false);
    h.wait();

    // #then
    expect(h.writes).toEqual([]);
  });

  it('waits for an open panel to close before writing', () => {
    // #given
    const h = createUrlHarness({ url: '/', station: 0, reported: true });
    h.setDialogOpen(true);
    h.report(3);
    h.wait();

    // #when
    h.setDialogOpen(false);

    // #then
    expect(h.writes).toEqual(['/#ehlo']);
  });
});

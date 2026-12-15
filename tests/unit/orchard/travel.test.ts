import { describe, expect, it, vi } from 'vitest';
import {
  createTraveller, MAX_TRAVEL_MS, MIN_TRAVEL_MS, PER_STATION_MS, REST_DELAY_MS, restStation, travelDuration, type RestInput,
} from '../../../src/orchard/travel';

function fakeEnv() {
  let now = 0;
  let y = 0;
  let next = 1;
  const frames = new Map<number, (now: number) => void>();
  return {
    env: {
      now: (): number => now,
      raf: (cb: (now: number) => void): number => {
        frames.set(next, cb);
        return next++;
      },
      caf: (id: number): void => void frames.delete(id),
      scrollY: (): number => y,
      scrollTo: (top: number): void => {
        y = Math.round(top);
      },
    },
    advance(ms: number): void {
      now += ms;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((cb) => cb(now));
    },
    setY(value: number): void {
      y = value;
    },
    y: (): number => y,
  };
}

const flush = (): Promise<void> => Promise.resolve();

describe('travelDuration', () => {
  it('takes longer for longer trips, within limits', () => {
    // #then
    expect([travelDuration(0.1), travelDuration(1), travelDuration(9)]).toEqual([MIN_TRAVEL_MS, PER_STATION_MS, MAX_TRAVEL_MS]);
  });
});

describe('traveller', () => {
  it('starts slowly and lands exactly on the target', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);

    // #when
    f.advance(16);
    const early = f.y();
    for (let i = 0; i < 70; i++) f.advance(16);
    await flush();

    // #then
    expect(early).toBeLessThan(20);
    expect(f.y()).toBe(1000);
    expect(arrived).toBe(true);
  });

  it('cancels when the page scrolls somewhere it did not put it', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);
    f.advance(16);

    // #when
    f.setY(500);
    traveller.noticeScroll();
    await flush();

    // #then
    expect(arrived).toBe(false);
    expect(traveller.running()).toBe(false);
  });

  it('keeps going through the scroll events it causes itself', () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    traveller.go(1000, 2, 1000).catch(() => undefined);
    f.advance(16);

    // #when
    traveller.noticeScroll();

    // #then
    expect(traveller.running()).toBe(true);
  });

  it('hands over to a new trip, ending the old one as not arrived', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let first: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (first = a)).catch(() => undefined);
    f.advance(16);

    // #when
    traveller.go(0, 0, 1000).catch(() => undefined);
    await flush();

    // #then
    expect(first).toBe(false);
    expect(traveller.station()).toBe(0);
  });

  it('lands exactly on the target when the tab was hidden past the end of the trip', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1400).then((a) => (arrived = a)).catch(() => undefined);
    f.advance(16);

    // #when
    f.advance(5000);
    await flush();

    // #then
    expect(f.y()).toBe(1000);
    expect(arrived).toBe(true);
  });

  it('lands exactly on a new top when retargeted mid-trip, and still counts as arrived', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);
    for (let i = 0; i < 20; i++) f.advance(16);

    // #when
    traveller.retarget(1600);
    for (let i = 0; i < 60; i++) f.advance(16);
    await flush();

    // #then
    expect([f.y(), arrived]).toEqual([1600, true]);
  });

  it('keeps its station and its own scrolls when retargeted', () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    traveller.go(1000, 2, 1000).catch(() => undefined);
    f.advance(16);
    f.setY(f.y() + 300);

    // #when
    traveller.retarget(1600);
    traveller.noticeScroll();

    // #then
    expect([traveller.running(), traveller.station()]).toEqual([true, 2]);
  });

  it('ignores a retarget when no trip is running', () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    f.setY(200);

    // #when
    traveller.retarget(1600);
    f.advance(16);

    // #then
    expect([f.y(), traveller.running()]).toEqual([200, false]);
  });

  it('warns, ends as not arrived and stops running when the page refuses to scroll', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller({ ...f.env, scrollTo: (): void => { throw new Error('no scrolling here'); } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let arrived: boolean | undefined;
    traveller.go(1000, 2, 1000).then((a) => (arrived = a)).catch(() => undefined);

    // #when
    f.advance(16);
    await flush();
    const warned = warn.mock.calls[0]?.[0];
    warn.mockRestore();

    // #then
    expect([arrived, traveller.running(), warned]).toEqual([false, false, 'orchurate: the walk could not scroll']);
  });

  it('stops writing scroll positions once cancelled', async () => {
    // #given
    const f = fakeEnv();
    const traveller = createTraveller(f.env);
    traveller.go(1000, 2, 1000).catch(() => undefined);
    f.advance(16);
    const at = f.y();

    // #when
    traveller.cancel();
    f.advance(500);
    await flush();

    // #then
    expect(f.y()).toBe(at);
    expect(traveller.station()).toBeNull();
  });
});

describe('restStation', () => {
  const quiet: RestInput = { now: 1000, lastUserAt: 1000 - REST_DELAY_MS, touching: false, travelling: false, dialogOpen: false, target: 2.3 };

  it('drifts to the nearest station once the scroll has been quiet long enough', () => {
    // #then
    expect(restStation(quiet)).toBe(2);
  });

  it('waits while momentum scrolling is still arriving', () => {
    // #then
    expect(restStation({ ...quiet, lastUserAt: quiet.now - REST_DELAY_MS + 1 })).toBeNull();
  });

  it('never drifts while a finger is down, a trip is running or a dialog is open', () => {
    // #then
    expect([
      restStation({ ...quiet, touching: true }),
      restStation({ ...quiet, travelling: true }),
      restStation({ ...quiet, dialogOpen: true }),
    ]).toEqual([null, null, null]);
  });

  it('leaves the camera alone when it already stands at a station', () => {
    // #then
    expect(restStation({ ...quiet, target: 2.01 })).toBeNull();
  });
});

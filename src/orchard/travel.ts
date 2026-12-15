export const PER_STATION_MS = 1400;
export const MIN_TRAVEL_MS = 900;
export const MAX_TRAVEL_MS = 4000;
export const REST_DELAY_MS = 450;
export const REST_MIN_GAP = 0.02;
const OWN_SCROLL_SLACK = 2;

export interface TravelEnv {
  now(): number;
  raf(cb: (now: number) => void): number;
  caf(id: number): void;
  scrollY(): number;
  scrollTo(top: number): void;
}

export interface Traveller {
  go(top: number, station: number, durationMs: number): Promise<boolean>;
  retarget(top: number): void;
  cancel(): void;
  running(): boolean;
  station(): number | null;
  noticeScroll(): void;
}

export interface RestInput {
  now: number;
  lastUserAt: number;
  touching: boolean;
  travelling: boolean;
  dialogOpen: boolean;
  target: number;
}

interface Trip {
  from: number;
  to: number;
  start: number;
  duration: number;
  station: number;
  written: number;
  resolve: (arrived: boolean) => void;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);

export function travelDuration(gap: number): number {
  return clamp(gap * PER_STATION_MS, MIN_TRAVEL_MS, MAX_TRAVEL_MS);
}

export function createTraveller(env: TravelEnv): Traveller {
  let trip: Trip | null = null;
  let frame: number | null = null;

  const finish = (arrived: boolean): void => {
    if (!trip) return;
    const { resolve } = trip;
    trip = null;
    if (frame !== null) env.caf(frame);
    frame = null;
    resolve(arrived);
  };

  const tick = (now: number): void => {
    frame = null;
    if (!trip) return;
    try {
      const p = clamp((now - trip.start) / trip.duration, 0, 1);
      env.scrollTo(trip.from + (trip.to - trip.from) * easeInOut(p));
      trip.written = env.scrollY();
      if (p >= 1) finish(true);
      else frame = env.raf(tick);
    } catch (err) {
      console.warn('orchurate: the walk could not scroll', err);
      finish(false);
    }
  };

  return {
    go(top: number, station: number, durationMs: number): Promise<boolean> {
      finish(false);
      return new Promise<boolean>((resolve) => {
        const from = env.scrollY();
        trip = { from, to: top, start: env.now(), duration: Math.max(1, durationMs), station, written: from, resolve };
        frame = env.raf(tick);
      });
    },
    retarget(top: number): void {
      if (!trip) return;
      const now = env.now();
      const from = env.scrollY();
      trip.duration = Math.max(1, trip.duration - (now - trip.start));
      trip.start = now;
      trip.from = from;
      trip.to = top;
      trip.written = from;
    },
    cancel: (): void => finish(false),
    running: (): boolean => trip !== null,
    station: (): number | null => trip?.station ?? null,
    noticeScroll(): void {
      if (trip && Math.abs(env.scrollY() - trip.written) > OWN_SCROLL_SLACK) finish(false);
    },
  };
}

export function restStation(i: RestInput): number | null {
  if (i.touching || i.travelling || i.dialogOpen) return null;
  if (i.now - i.lastUserAt < REST_DELAY_MS) return null;
  const nearest = Math.round(i.target);
  return Math.abs(i.target - nearest) < REST_MIN_GAP ? null : nearest;
}

import type { OrchardHandle } from '../orchard/scene';
import { restartStationFade } from '../orchard/station-fade';
import type { StationKind } from '../orchard/walk';

export const STROLL_DWELL_MS: Record<StationKind, number> = { opening: 4000, tree: 6000, clearing: 12000 };
export const STROLL_ARRIVAL_GRACE_MS = 4000;
const NON_NAVIGATION_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'];

interface WakeLockLike {
  release(): Promise<void>;
}

export function keyStopsStroll(e: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean {
  return !(e.altKey || e.ctrlKey || e.metaKey || NON_NAVIGATION_KEYS.includes(e.key));
}

export function strollNext(station: number, stationCount: number): { station: number; loop: boolean } {
  return station >= stationCount - 1 ? { station: 0, loop: true } : { station: station + 1, loop: false };
}

export function initStroll(handle: OrchardHandle, doc: Document = document, win: Window = window): void {
  const button = doc.getElementById('stroll-toggle');
  if (!button) return;
  const canvas = handle.renderer.domElement;
  let on = false;
  let timer: number | null = null;
  let watchdog: number | null = null;
  let lock: WakeLockLike | null = null;
  let awaiting: number | null = null;

  const clearWatchdog = (): void => {
    if (watchdog !== null) win.clearTimeout(watchdog);
    watchdog = null;
  };
  const clear = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
    clearWatchdog();
  };
  const releaseLock = (): void => {
    lock?.release().catch((err: unknown) => console.warn('orchurate: could not release the wake lock', err));
    lock = null;
  };
  const requestLock = (): void => {
    const wakeLock = (win.navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> } }).wakeLock;
    wakeLock
      ?.request('screen')
      .then((l) => {
        if (on) {
          releaseLock();
          lock = l;
        } else l.release().catch((err: unknown) => console.warn('orchurate: could not release the wake lock', err));
      })
      .catch((err: unknown) => console.warn('orchurate: Stroll runs without a wake lock', err));
  };
  const stop = (): void => {
    on = false;
    awaiting = null;
    clear();
    releaseLock();
    render();
  };
  const step = (): void => {
    timer = null;
    if (!on) return;
    if (doc.querySelector('dialog[open]')) {
      stop();
      return;
    }
    const next = strollNext(handle.currentStation().station, handle.walk.stationCount);
    if (next.loop) {
      restartStationFade(canvas);
    }
    awaiting = next.station;
    handle.gotoStation(next.station, next.loop);
    watchdog = win.setTimeout(() => arrive(next.station), STROLL_ARRIVAL_GRACE_MS);
  };
  const arrive = (station: number): void => {
    clearWatchdog();
    if (!on || awaiting !== station) return;
    awaiting = null;
    schedule(station);
  };
  const schedule = (station: number): void => {
    clear();
    if (!on || doc.hidden) return;
    const kind: StationKind = station <= 0 ? 'opening' : station >= handle.walk.stationCount - 1 ? 'clearing' : 'tree';
    timer = win.setTimeout(step, STROLL_DWELL_MS[kind]);
  };
  const render = (): void => {
    button.setAttribute('aria-pressed', String(on));
    doc.body.toggleAttribute('data-strolling', on);
  };
  const start = (): void => {
    on = true;
    render();
    requestLock();
    schedule(handle.currentStation().station);
  };

  button.addEventListener('click', () => (on ? stop() : start()));
  const interrupt = (e: Event): void => {
    if (!on) return;
    const onButton = button.contains(e.target as Node | null);
    const key = e.type === 'keydown' ? (e as KeyboardEvent) : null;
    if (key && !keyStopsStroll(key)) return;
    const activating = key !== null && (key.key === 'Enter' || key.key === ' ');
    if (onButton && (!key || activating)) return;
    stop();
  };
  for (const name of ['wheel', 'touchstart', 'keydown', 'pointerdown']) doc.addEventListener(name, interrupt, { capture: true, passive: true });
  win.addEventListener('orchard:station', (e) => {
    const { station } = (e as CustomEvent<{ station: number }>).detail;
    if (awaiting === station) arrive(station);
  });
  win.addEventListener('orchard:open', () => {
    if (on) stop();
  });
  doc.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (doc.hidden) clear();
    else {
      awaiting = null;
      requestLock();
      schedule(handle.currentStation().station);
    }
  });
  render();
}

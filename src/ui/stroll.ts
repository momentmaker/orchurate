import type { OrchardHandle } from '../orchard/scene';
import { restartStationFade } from '../orchard/station-fade';
import type { StationKind } from '../orchard/walk';
import { keyInterrupts } from './interrupt-keys';

export const STROLL_DWELL_MS: Record<StationKind, number> = { opening: 4000, tree: 6000, clearing: 12000 };
export const STROLL_WALK_MS = 7000;

interface WakeLockLike {
  release(): Promise<void>;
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
  let lock: WakeLockLike | null = null;
  let walkId = 0;

  const clear = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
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
    walkId += 1;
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
      handle.gotoStation(next.station, true);
      schedule(next.station);
      return;
    }
    const mine = ++walkId;
    handle
      .walkTo(next.station, STROLL_WALK_MS)
      .then((arrived) => {
        if (!on || mine !== walkId) return;
        if (arrived) schedule(next.station);
        else stop();
      })
      .catch((err: unknown) => console.warn('orchurate: Stroll could not walk on', err));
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
    if (key && !keyInterrupts(key)) return;
    const activating = key !== null && (key.key === 'Enter' || key.key === ' ');
    if (onButton && (!key || activating)) return;
    stop();
  };
  for (const name of ['wheel', 'touchstart', 'keydown', 'pointerdown']) doc.addEventListener(name, interrupt, { capture: true, passive: true });
  win.addEventListener('orchard:open', () => {
    if (on) stop();
  });
  doc.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (doc.hidden) clear();
    else {
      requestLock();
      schedule(handle.currentStation().station);
    }
  });
  render();
}

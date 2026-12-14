import type { OrchardHandle } from '../orchard/scene';
import { hashForStation, stationForLocation } from '../orchard/walk';

export const URL_DEBOUNCE_MS = 400;

export function initUrlFollow(handle: OrchardHandle, win: Window = window, doc: Document = document): void {
  const ids = handle.overview.projects.map((p) => p.entry.id);
  let timer: number | null = null;

  const write = (): void => {
    if (!handle.stationReported() || doc.querySelector('dialog[open]')) return;
    const { pathname, search, hash } = win.location;
    const station = handle.currentStation().station;
    if (stationForLocation(pathname, hash, handle.walk, ids) === station) return;
    const next = hashForStation(station, handle.walk, ids, search);
    if (pathname + search + hash !== next) win.history.replaceState(null, '', next);
  };
  const schedule = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      timer = null;
      write();
    }, URL_DEBOUNCE_MS);
  };

  win.addEventListener('orchard:station', schedule);
  win.addEventListener('hashchange', () => {
    const { pathname, hash } = win.location;
    if (stationForLocation(pathname, hash, handle.walk, ids) !== null || doc.getElementById(hash.slice(1))) return;
    schedule();
  });
  doc.addEventListener('close', write, { capture: true });
  if (handle.stationReported()) schedule();
}

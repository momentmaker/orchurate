import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { hashForStation } from '../orchard/walk';

export const URL_DEBOUNCE_MS = 400;

export function initUrlFollow(handle: OrchardHandle, win: Window = window, doc: Document = document): void {
  const ids = handle.overview.projects.map((p) => p.entry.id);
  let timer: number | null = null;
  win.addEventListener('orchard:station', (e) => {
    const { station } = (e as CustomEvent<StationDetail>).detail;
    if (timer !== null) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      timer = null;
      if (doc.querySelector('dialog[open]')) return;
      const next = hashForStation(station, handle.walk, ids);
      if (win.location.pathname + win.location.hash !== next) win.history.replaceState(null, '', next);
    }, URL_DEBOUNCE_MS);
  });
}

import type { OrchardHandle } from '../orchard/scene';
import { hashForStation } from '../orchard/walk';

export const URL_DEBOUNCE_MS = 400;

export function initUrlFollow(handle: OrchardHandle, win: Window = window, doc: Document = document): void {
  const ids = handle.overview.projects.map((p) => p.entry.id);
  let timer: number | null = null;

  const write = (): void => {
    if (doc.querySelector('dialog[open]')) return;
    const next = hashForStation(handle.currentStation().station, handle.walk, ids);
    if (win.location.pathname + win.location.hash !== next) win.history.replaceState(null, '', next);
  };
  const schedule = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      timer = null;
      write();
    }, URL_DEBOUNCE_MS);
  };

  win.addEventListener('orchard:station', schedule);
  doc.addEventListener('close', write, { capture: true });
  schedule();
}

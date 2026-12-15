import type { OrchardState } from './scene';
import type { Overview } from '../lib/types';
import { stationForLocation } from './walk';

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export async function startOrchard(): Promise<OrchardState> {
  const body = document.body;
  const canvasHost = document.getElementById('canvas-host');
  const track = document.getElementById('orchard-track');
  const tagHost = document.getElementById('tags');
  if (!canvasHost || !track || !tagHost || !hasWebGL()) {
    body.dataset.orchard = 'unavailable';
    return 'unavailable';
  }
  try {
    const res = await fetch('/data/overview.json');
    if (!res.ok) throw new Error(`overview.json answered ${res.status}`);
    const overview = (await res.json()) as Overview;
    const [{ createOrchard }, { attachLife }, { playIntro }] = await Promise.all([import('./scene'), import('./life'), import('./intro-view')]);
    let state: OrchardState = 'running';
    const handle = await createOrchard({
      canvasHost,
      track,
      tagHost,
      overview,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onState: (s) => {
        state = s;
        body.dataset.orchard = s;
      },
    });
    const ids = overview.projects.map((p) => p.entry.id);
    const initial = stationForLocation(window.location.pathname, window.location.hash, handle.walk, ids);
    window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station: initial ?? 0, instant: true } }));
    attachLife(handle);
    playIntro(handle, () => new Date(), initial === null);
    const { attachExtras } = await import('./extras');
    attachExtras(handle, { now: () => new Date() });
    return state;
  } catch (err) {
    console.error('orchard failed to start; showing the plain list', err);
    body.dataset.orchard = 'unavailable';
    return 'unavailable';
  }
}

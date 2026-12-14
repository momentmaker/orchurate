import type { Overview } from '../lib/types';

export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export async function startOrchard(): Promise<void> {
  const body = document.body;
  const canvasHost = document.getElementById('canvas-host');
  const track = document.getElementById('orchard-track');
  const tagHost = document.getElementById('tags');
  if (!canvasHost || !track || !tagHost || !hasWebGL()) {
    body.dataset.orchard = 'unavailable';
    return;
  }
  try {
    const res = await fetch('/data/overview.json');
    if (!res.ok) throw new Error(`overview.json answered ${res.status}`);
    const overview = (await res.json()) as Overview;
    const { createOrchard } = await import('./scene');
    const { attachLife } = await import('./life');
    const handle = await createOrchard({
      canvasHost,
      track,
      tagHost,
      overview,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      onState: (state) => {
        body.dataset.orchard = state;
      },
    });
    attachLife(handle);
    const { attachExtras } = await import('./extras');
    attachExtras(handle, { now: () => new Date() });
  } catch (err) {
    console.error('orchard failed to start; showing the plain list', err);
    body.dataset.orchard = 'unavailable';
  }
}

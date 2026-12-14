import type { Overview } from '../lib/types';

export const HOME_DISTANCE_SCALE = 2.2;

export interface CaptureFraming {
  index: number;
  distanceScale: number;
  needsDetail: boolean;
  projectIndex: number | null;
}

export function captureTime(now: Date): Date {
  const d = new Date(now);
  d.setHours(22, 0, 0, 0);
  return d;
}

export function captureFraming(id: string, overview: Overview): CaptureFraming {
  const i = overview.projects.findIndex((p) => p.entry.id === id);
  if (i < 0) {
    return { index: Math.max(0, (overview.projects.length - 1) / 2), distanceScale: HOME_DISTANCE_SCALE, needsDetail: false, projectIndex: null };
  }
  return { index: i, distanceScale: 1, needsDetail: overview.projects[i].hasDetail, projectIndex: i };
}

function required(doc: Document, id: string): HTMLElement {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`capture page is missing #${id}`);
  return el;
}

export async function startCapture(doc: Document = document, win: Window = window): Promise<void> {
  const body = doc.body;
  const id = new URLSearchParams(win.location.search).get('id') ?? 'home';
  const res = await fetch('/data/overview.json');
  if (!res.ok) throw new Error(`overview.json answered ${res.status}`);
  const overview = (await res.json()) as Overview;
  const framing = captureFraming(id, overview);
  if (framing.projectIndex !== null) {
    const entry = overview.projects[framing.projectIndex].entry;
    required(doc, 'og-name').textContent = entry.name;
    required(doc, 'og-tagline').textContent = entry.tagline;
    required(doc, 'og-kind').textContent = entry.zone === 'vault' ? `${entry.kind} · seed vault` : entry.kind;
  }
  const at = captureTime(new Date());
  const markReady = (): void => {
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
      body.dataset.captureReady = 'true';
    }));
  };
  const [{ createOrchard }, { attachLife }, { attachExtras }] = await Promise.all([import('./scene'), import('./life'), import('./extras')]);
  const handle = await createOrchard({
    canvasHost: required(doc, 'canvas-host'),
    track: required(doc, 'orchard-track'),
    tagHost: required(doc, 'tags'),
    overview,
    reducedMotion: true,
    fixedTarget: framing.index,
    distanceScale: framing.distanceScale,
    onState: (state) => {
      body.dataset.orchard = state;
    },
    onDetailLoaded: (index) => {
      if (index === framing.index) markReady();
    },
    onDetailFailed: (index, err) => {
      if (index === framing.index) body.dataset.captureError = String(err);
    },
  });
  attachLife(handle, { now: () => at });
  attachExtras(handle, { now: () => at, capture: true });
  handle.requestRender();
  if (!framing.needsDetail) markReady();
}

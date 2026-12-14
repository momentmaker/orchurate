import type { Overview } from '../lib/types';
import { walkOrder } from './spiral';
import { walkFrom } from './walk';

export interface CaptureFraming {
  station: number;
  needsDetail: boolean;
  projectIndex: number | null;
}

export function captureTime(now: Date): Date {
  const d = new Date(now);
  d.setHours(22, 0, 0, 0);
  return d;
}

export function captureFraming(id: string, overview: Overview): CaptureFraming {
  const walk = walkFrom(walkOrder(overview.projects), overview.projects.length);
  const i = overview.projects.findIndex((p) => p.entry.id === id);
  if (i < 0) return { station: walk.stationCount - 1, needsDetail: false, projectIndex: null };
  return { station: walk.stationOf[i], needsDetail: overview.projects[i].hasDetail, projectIndex: i };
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
    fixedTarget: framing.station,
    onState: (state) => {
      body.dataset.orchard = state;
    },
    onDetailLoaded: (index) => {
      if (index === framing.projectIndex) markReady();
    },
    onDetailFailed: (index, err) => {
      if (index === framing.projectIndex) body.dataset.captureError = String(err);
    },
  });
  attachLife(handle, { now: () => at });
  attachExtras(handle, { now: () => at, capture: true });
  handle.requestRender();
  if (!framing.needsDetail) markReady();
}

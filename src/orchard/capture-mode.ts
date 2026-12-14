import type { Overview } from '../lib/types';
import { VFOV_DEG } from './camera';
import { layoutSpiral, walkOrder, type XZ } from './spiral';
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

const HOME_PITCH_DEG = 68;
const HOME_TREE_REACH = 6;
const HOME_MARGIN = 1.05;

export interface HomePose {
  position: [number, number, number];
  lookAt: [number, number, number];
}

export function homePose(overview: Overview, aspect: number): HomePose {
  const { positions, stations } = layoutSpiral(overview.projects);
  const n = Math.max(positions.length, 1);
  const center: XZ = { x: positions.reduce((sum, p) => sum + p.x, 0) / n, z: positions.reduce((sum, p) => sum + p.z, 0) / n };
  const reach = positions.reduce((far, p) => Math.max(far, Math.hypot(p.x - center.x, p.z - center.z)), 0) + HOME_TREE_REACH;
  const clearing = stations[stations.length - 1];
  const from = clearing.kind === 'clearing' ? clearing.from : { x: 0, z: 1 };
  const pitch = (HOME_PITCH_DEG * Math.PI) / 180;
  const halfV = (VFOV_DEG / 2) * (Math.PI / 180);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  const dist = HOME_MARGIN * Math.max(reach / Math.tan(halfH), (reach * Math.sin(pitch)) / Math.tan(halfV));
  return {
    position: [center.x + from.x * dist * Math.cos(pitch), dist * Math.sin(pitch), center.z + from.z * dist * Math.cos(pitch)],
    lookAt: [center.x, 0, center.z],
  };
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
  if (id === 'home') {
    body.dataset.captureHome = 'true';
    handle.onBeforeRender((camera) => {
      const pose = homePose(overview, camera.aspect);
      camera.position.set(...pose.position);
      camera.lookAt(...pose.lookAt);
    });
  }
  attachLife(handle, { now: () => at });
  attachExtras(handle, { now: () => at, capture: true });
  handle.requestRender();
  if (id === 'home') await handle.loadAllDetails();
  if (!framing.needsDetail) markReady();
}

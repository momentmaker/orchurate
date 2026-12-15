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

export const HOME_PITCH_DEG = 42;
export const HOME_FILL = 0.88;
const HOME_TREE_HEIGHT = 7;
const HOME_LOOK_HEIGHT = 3;

export interface HomePose {
  position: [number, number, number];
  lookAt: [number, number, number];
}

type Point = [number, number, number];

export function projectHome(pose: HomePose, point: Point, aspect: number): { x: number; y: number } {
  const halfV = Math.tan(((VFOV_DEG / 2) * Math.PI) / 180);
  const forward = [pose.lookAt[0] - pose.position[0], pose.lookAt[1] - pose.position[1], pose.lookAt[2] - pose.position[2]];
  const length = Math.hypot(forward[0], forward[1], forward[2]);
  const f = forward.map((v) => v / length);
  const rightLength = Math.hypot(f[0], f[2]) || 1;
  const r = [-f[2] / rightLength, 0, f[0] / rightLength];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = [point[0] - pose.position[0], point[1] - pose.position[1], point[2] - pose.position[2]];
  const depth = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
  const dot = (v: number[]): number => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  return { x: dot(r) / (depth * halfV * aspect), y: dot(u) / (depth * halfV) };
}

function homePoints(positions: XZ[]): Point[] {
  return positions.flatMap((p): Point[] => [[p.x, 0, p.z], [p.x, HOME_TREE_HEIGHT, p.z]]);
}

export function homePose(overview: Overview, aspect: number): HomePose {
  const { positions, stations } = layoutSpiral(overview.projects);
  const xs = positions.map((p) => p.x);
  const zs = positions.map((p) => p.z);
  const mid = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2;
  const center: XZ = positions.length ? { x: mid(xs), z: mid(zs) } : { x: 0, z: 0 };
  const clearing = stations[stations.length - 1];
  const from = clearing.kind === 'clearing' ? clearing.from : { x: 0, z: 1 };
  const pitch = (HOME_PITCH_DEG * Math.PI) / 180;
  const points = homePoints(positions);
  const poseAt = (dist: number): HomePose => ({
    position: [center.x + from.x * dist * Math.cos(pitch), HOME_LOOK_HEIGHT + dist * Math.sin(pitch), center.z + from.z * dist * Math.cos(pitch)],
    lookAt: [center.x, HOME_LOOK_HEIGHT, center.z],
  });
  const fits = (dist: number): boolean => {
    const pose = poseAt(dist);
    return points.every((pt) => {
      const { x, y } = projectHome(pose, pt, aspect);
      return Math.abs(x) <= HOME_FILL && Math.abs(y) <= HOME_FILL;
    });
  };
  let near = 1;
  let far = 1000;
  for (let i = 0; i < 40; i++) {
    const dist = (near + far) / 2;
    if (fits(dist)) far = dist;
    else near = dist;
  }
  return poseAt(far);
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
  attachLife(handle, { now: () => at, capture: true });
  attachExtras(handle, { now: () => at, capture: true });
  handle.requestRender();
  if (id === 'home') await handle.loadAllDetails();
  if (!framing.needsDetail) markReady();
}

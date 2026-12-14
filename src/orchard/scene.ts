import * as THREE from 'three';
import type { Overview, OverviewProject } from '../lib/types';
import { drawAtlas } from './atlas-draw';
import { layoutAtlas } from './atlas-layout';
import { cameraPose, indexForScroll, scrollForIndex, stepCamera, stepSway, type CameraState } from './camera';
import { createGround } from './ground';
import { layoutPath } from './layout';
import { createDetailLoader } from './loader';
import { hitTest, type HitCandidate } from './picking';
import { createQualityController, densityForBudget, glyphBudget, targetFpsFor } from './quality';
import { createTags, placeTag } from './tags';
import { createTreeView, disposeTreeView, setHighlight, type TreeView, type ViewContext } from './tree-view';

export type OrchardState = 'running' | 'frozen' | 'unavailable';

export interface OrchardHandle {
  overview: Overview;
  views: TreeView[];
  scene: THREE.Scene;
  ctx: ViewContext;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  canvasHost: HTMLElement;
  isPhone: boolean;
  reducedMotion: boolean;
  requestRender(): void;
  cameraT(): number;
  density(): number;
  onFrame(cb: (nowSec: number, dt: number, visible: Set<number>) => void): void;
  onBeforeRender(cb: (cameraX: number) => void): void;
  onViewReplaced(cb: (oldView: TreeView, newView: TreeView) => void): void;
  addClickHandler(fn: (x: number, y: number) => boolean): void;
}

export interface OrchardOptions {
  fixedTarget?: number;
  distanceScale?: number;
  onDetailLoaded?: (index: number) => void;
  onDetailFailed?: (index: number, err: unknown) => void;
  canvasHost: HTMLElement;
  track: HTMLElement;
  tagHost: HTMLElement;
  overview: Overview;
  reducedMotion: boolean;
  onState: (s: OrchardState) => void;
}

const IDLE_MS = 6000;
const TRACK_STEP_VH = 45;
const VISIBLE_RANGE = 2.5;
const TAG_RANGE = 3;

export async function createOrchard(opts: OrchardOptions): Promise<OrchardHandle> {
  const { canvasHost, track, tagHost, overview, reducedMotion, onState } = opts;
  const projects = overview.projects;
  const count = projects.length;
  track.style.height = `${100 + Math.max(0, count - 1) * TRACK_STEP_VH}vh`;

  const atlas = layoutAtlas(overview.charset);
  const texture = new THREE.CanvasTexture(await drawAtlas(atlas));
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x03060c);
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const ctx: ViewContext = { atlas, texture, uScale: { value: 400 }, uSky: { value: 1 } };
  const layout = layoutPath(projects.map((p) => p.entry.zone));
  scene.add(createGround(layout, ctx));
  const anomalyFor = (p: OverviewProject) =>
    overview.anomaly && overview.anomaly.projectId === p.entry.id
      ? { glyphIndex: overview.anomaly.glyphIndex, char: overview.anomaly.char }
      : null;

  const views: TreeView[] = projects.map((p, i) => {
    const view = createTreeView(p, p.glyphs, p.commits, ctx, { anomaly: anomalyFor(p) });
    view.group.position.set(layout.positions[i].x, 0, layout.positions[i].z);
    scene.add(view.group);
    return view;
  });
  const tags = createTags(tagHost, projects);

  const frameCallbacks: Array<(nowSec: number, dt: number, visible: Set<number>) => void> = [];
  const replacedCallbacks: Array<(oldView: TreeView, newView: TreeView) => void> = [];
  const beforeRenderCallbacks: Array<(cameraX: number) => void> = [];
  const clickHandlers: Array<(x: number, y: number) => boolean> = [];

  const isPhone = window.matchMedia('(pointer: coarse)').matches;
  const quality = createQualityController({ targetFps: targetFpsFor(isPhone), minDensity: 0.25 });
  const budget = glyphBudget(isPhone);
  const applyDensity = () => {
    const total = views.reduce((n, v) => n + v.glyphCount, 0);
    const density = densityForBudget(total, budget) * quality.density();
    for (const v of views) v.points.geometry.setDrawRange(0, Math.max(1, Math.floor(v.glyphCount * density)));
  };
  applyDensity();

  const trackTop = () => track.getBoundingClientRect().top + window.scrollY;
  const currentTarget = () =>
    opts.fixedTarget ?? indexForScroll(window.scrollY, count, trackTop(), track.offsetHeight, window.innerHeight);
  const scrollToIndex = (i: number, instant = false) =>
    window.scrollTo({
      top: scrollForIndex(i, count, trackTop(), track.offsetHeight, window.innerHeight),
      behavior: reducedMotion || instant ? 'auto' : 'smooth',
    });

  let cam: CameraState = { t: currentTarget(), target: currentTarget() };
  let last = performance.now();
  let lastInput = last;
  let swayAmplitude = 0;
  let hovered: number | null = null;
  let listLit: number | null = null;
  let renderQueued = false;

  const loader = createDetailLoader(async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
  });

  const requestRender = () => {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame((now) => {
      renderQueued = false;
      frame(now);
    });
  };

  const upgrade = (i: number) => {
    const project = projects[i];
    if (!project || !project.hasDetail || views[i].detailLoaded) return;
    loader.load(project.entry.id).then((detail) => {
      if (!detail || views[i].detailLoaded) return;
      const old = views[i];
      const next = createTreeView(project, detail.glyphs, detail.commits, ctx, { anomaly: anomalyFor(project), files: detail.files });
      next.detailLoaded = true;
      next.group.position.copy(old.group.position);
      scene.remove(old.group);
      disposeTreeView(old);
      scene.add(next.group);
      views[i] = next;
      opts.onDetailLoaded?.(i);
      if (hovered === i || listLit === i) setHighlight(next, true);
      replacedCallbacks.forEach((cb) => cb(old, next));
      applyDensity();
      requestRender();
    }).catch((err: unknown) => {
      console.warn(`orchurate: could not load the detail for ${project.entry.id}`, err);
      opts.onDetailFailed?.(i, err);
    });
  };

  const indexOfId = (id: string | null) => (id === null ? null : projects.findIndex((p) => p.entry.id === id));

  const projected = new THREE.Vector3();
  const updateTags = (w: number, h: number) => {
    views.forEach((v, i) => {
      projected.set(v.group.position.x, v.built.height + 0.8, v.group.position.z).project(camera);
      const visible =
        Math.abs(i - cam.t) < TAG_RANGE && projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
      placeTag(tags[i], ((projected.x + 1) / 2) * w, ((1 - projected.y) / 2) * h, visible);
    });
  };

  const candidates = (w: number, h: number): HitCandidate[] =>
    views.map((v) => {
      const center = new THREE.Vector3(v.group.position.x, v.built.height * 0.55, v.group.position.z);
      const edge = center.clone().add(new THREE.Vector3(Math.max(v.built.radius, 0.8), 0, 0));
      const depth = center.distanceTo(camera.position);
      center.project(camera);
      edge.project(camera);
      const x = ((center.x + 1) / 2) * w;
      const y = ((1 - center.y) / 2) * h;
      const r = Math.abs(((edge.x + 1) / 2) * w - x) * 1.1;
      return { id: v.id, x, y, r, depth };
    });

  const setHovered = (index: number | null) => {
    if (index === hovered) return;
    if (hovered !== null && hovered !== listLit) setHighlight(views[hovered], false);
    hovered = index;
    if (hovered !== null) setHighlight(views[hovered], true);
    renderer.domElement.style.cursor = hovered === null ? '' : 'pointer';
    window.dispatchEvent(new CustomEvent('orchard:hover', { detail: { id: hovered === null ? null : views[hovered].id } }));
    requestRender();
  };

  function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const target = currentTarget();
    cam = reducedMotion ? { t: target, target } : stepCamera({ t: cam.t, target }, dt);
    swayAmplitude = reducedMotion ? 0 : stepSway(swayAmplitude, now - lastInput > IDLE_MS, dt);
    const sway = swayAmplitude * Math.sin((now / 1000) * 0.15) * 0.6;
    const pose = cameraPose(cam.t, layout.positions, sway, opts.distanceScale ?? 1);
    camera.position.set(...pose.position);
    camera.lookAt(...pose.lookAt);

    const near = Math.round(cam.t);
    upgrade(near);
    upgrade(near + 1);

    const visible = new Set<number>();
    views.forEach((_, i) => {
      if (Math.abs(i - cam.t) < VISIBLE_RANGE) visible.add(i);
    });
    if (!reducedMotion) frameCallbacks.forEach((cb) => cb(now / 1000, dt, visible));

    beforeRenderCallbacks.forEach((cb) => cb(camera.position.x));
    updateTags(canvasHost.clientWidth, canvasHost.clientHeight);
    renderer.render(scene, camera);
    if (!reducedMotion && quality.tick(now)) applyDensity();
  }

  const resize = () => {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    ctx.uScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y * 0.5;
    requestRender();
  };
  new ResizeObserver(resize).observe(canvasHost);
  resize();

  let pageVisible = !document.hidden;
  let trackVisible = true;
  const updateLoop = () => renderer.setAnimationLoop(pageVisible && trackVisible && !reducedMotion ? frame : null);
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    updateLoop();
  });
  new IntersectionObserver(([entry]) => {
    trackVisible = entry.isIntersecting;
    if (trackVisible) delete document.body.dataset.orchardOutOfView;
    else document.body.dataset.orchardOutOfView = '';
    updateLoop();
  }).observe(track);

  const markInput = () => {
    lastInput = performance.now();
    if (reducedMotion) requestRender();
  };
  window.addEventListener('scroll', markInput, { passive: true });

  let dragX: number | null = null;
  let dragged = false;
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    dragged = false;
  });
  window.addEventListener('pointerup', () => {
    dragX = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    markInput();
    if (dragX !== null && e.buttons) {
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 3) dragged = true;
      window.scrollBy(0, -dx * 2);
      dragX = e.clientX;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    setHovered(indexOfId(hitTest(e.clientX - rect.left, e.clientY - rect.top, candidates(rect.width, rect.height))));
  });
  canvas.addEventListener('pointerleave', () => setHovered(null));
  canvas.addEventListener('click', (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const handler of clickHandlers) if (handler(x, y)) return;
    const id = hitTest(x, y, candidates(rect.width, rect.height));
    if (id) window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id } }));
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const rect = track.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    markInput();
    scrollToIndex(Math.round(cam.t) + step);
  });

  window.addEventListener('orchard:jump', (e) => {
    markInput();
    scrollToIndex((e as CustomEvent<{ index: number }>).detail.index);
  });
  window.addEventListener('orchard:focus', (e) => {
    const { id, instant } = (e as CustomEvent<{ id: string; instant?: boolean }>).detail;
    const index = indexOfId(id);
    if (index === null || index < 0) return;
    upgrade(index);
    scrollToIndex(index, instant === true);
  });
  window.addEventListener('orchard:highlight', (e) => {
    const index = indexOfId((e as CustomEvent<{ id: string | null }>).detail.id);
    if (listLit !== null && listLit !== hovered) setHighlight(views[listLit], false);
    listLit = index !== null && index >= 0 ? index : null;
    if (listLit !== null) setHighlight(views[listLit], true);
    requestRender();
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer.setAnimationLoop(null);
    tags.forEach((t) => (t.hidden = true));
    onState('unavailable');
  });

  onState(reducedMotion ? 'frozen' : 'running');
  updateLoop();
  requestRender();

  return {
    overview,
    views,
    scene,
    ctx,
    renderer,
    camera,
    canvasHost,
    isPhone,
    reducedMotion,
    requestRender,
    cameraT: () => cam.t,
    density: () => quality.density(),
    onFrame: (cb) => frameCallbacks.push(cb),
    onBeforeRender: (cb) => beforeRenderCallbacks.push(cb),
    onViewReplaced: (cb) => replacedCallbacks.push(cb),
    addClickHandler: (fn) => clickHandlers.push(fn),
  };
}

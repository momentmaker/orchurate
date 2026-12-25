import * as THREE from 'three';
import type { Overview, OverviewProject } from '../lib/types';
import { drawAtlas } from './atlas-draw';
import { layoutAtlas } from './atlas-layout';
import { directionOf, indexForScroll, leanDirection, pointerLean, scrollForIndex, stepSway } from './camera';
import { createCameraPath, type CameraPath } from './camera-path';
import { daydreamLean, daydreamWanted, stepDaydream } from './daydream';
import { pathAlongs, stationAlongs, walkerAlong } from './path-glow';
import { createTraveller, restStation, travelDuration } from './travel';
import { createGround } from './ground';
import { createDetailLoader } from './loader';
import { applyPhoneDetail } from './phone-detail';
import { hitTest, type HitCandidate } from './picking';
import { createQualityController, densityForBudget, glyphBudget, targetFpsFor } from './quality';
import { layoutSpiral, type SpiralLayout } from './spiral';
import { restartStationFade } from './station-fade';
import { isTyping } from '../lib/dom';
import { clampToSafe, createTags, placeTag, tagInsets } from './tags';
import { NOT_GROWING } from './growth';
import { createRenderQueue } from './render-queue';
import { bindWindow, watchViewport } from './window-bindings';
import { createBreezeUniforms } from './materials';
import { createTreeView, disposeTreeView, setHighlight, type TreeView, type ViewContext } from './tree-view';
import { treeHues } from './tree-traits';
import { trailColors } from './trail-colors';
import { nearestStation, settledStation, stationKind, walkFrom, type StationKind, type Walk } from './walk';
import { keyInterrupts } from '../ui/interrupt-keys';
import { digitIndex } from '../ui/keys';
import { stepFrom, walkStep } from './walk-input';
import {
  BOB_HEIGHT,
  bobOffset,
  frameDt,
  GLIDE_RATE,
  GLIDE_SPEED,
  MAX_T_SPEED,
  PHONE_BOB_HEIGHT,
  stepBob,
  stepCap,
  stepGaze,
  SPRING_RATE,
  stepWalk,
  type BobState,
  type GazeState,
  type WalkState,
} from './walk-motion';

export type OrchardState = 'running' | 'frozen' | 'unavailable';

export interface ScreenPoint {
  x: number;
  y: number;
  r: number;
  visible: boolean;
}

export interface StationDetail {
  station: number;
  kind: StationKind;
  id: string | null;
}

export interface OrchardHandle {
  overview: Overview;
  views: TreeView[];
  scene: THREE.Scene;
  ctx: ViewContext;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  canvasHost: HTMLElement;
  layout: SpiralLayout;
  walk: Walk;
  hues: ReadonlyMap<string, number>;
  isPhone: boolean;
  reducedMotion: boolean;
  requestRender(): void;
  cameraT(): number;
  density(): number;
  screenOf(projectIndex: number): ScreenPoint;
  gotoStation(station: number, instant?: boolean): void;
  walkTo(station: number, durationMs: number): Promise<boolean>;
  currentStation(): StationDetail;
  stationReported(): boolean;
  loadAllDetails(onProgress?: (loaded: number, total: number) => void): Promise<void>;
  onFrame(cb: (nowSec: number, dt: number, visible: Set<number>) => void): void;
  onBeforeRender(cb: (camera: THREE.PerspectiveCamera) => void): void;
  onViewReplaced(cb: (oldView: TreeView, newView: TreeView) => void): void;
  addClickHandler(fn: (x: number, y: number) => boolean): void;
  dispose(): void;
}

export interface OrchardOptions {
  fixedTarget?: number;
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
const STATION_VH = 100;
const VISIBLE_RANGE = 2.5;
const TAG_RANGE = 2.5;
const LEAN_RATE = 3;
const SWAY_YAW = 0.06;
const PHONE_DETAIL_RANGES = { branches: 90, layers: 60, nearest: 3 };

export async function createOrchard(opts: OrchardOptions): Promise<OrchardHandle> {
  const { canvasHost, track, tagHost, overview, reducedMotion, onState } = opts;
  const projects = overview.projects;
  const layout = layoutSpiral(projects);
  const hues = treeHues(projects);
  const walk = walkFrom(layout.order, projects.length);
  track.style.height = `${100 + Math.max(0, walk.stationCount - 1) * STATION_VH}vh`;

  const atlas = layoutAtlas(overview.charset);
  const texture = new THREE.CanvasTexture(await drawAtlas(atlas));
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x03060c);
  const canvas = renderer.domElement;
  canvasHost.appendChild(canvas);

  const isPhone = window.matchMedia('(pointer: coarse)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  const ctx: ViewContext = { atlas, texture, uScale: { value: 400 }, uSky: { value: 1 }, uGrow: { value: NOT_GROWING }, breeze: createBreezeUniforms() };
  const uAlong = { value: 0 };
  const trailAlongs = pathAlongs(layout.path);
  scene.add(createGround(layout, ctx, isPhone, uAlong, trailColors(layout, projects, hues)));
  const anomalyFor = (p: OverviewProject) =>
    overview.anomaly && overview.anomaly.projectId === p.entry.id
      ? { glyphIndex: overview.anomaly.glyphIndex, char: overview.anomaly.char }
      : null;

  const views: TreeView[] = projects.map((p, i) => {
    const view = createTreeView(p, p.glyphs, p.commits, ctx, { anomaly: anomalyFor(p), color: hues.get(p.entry.id) });
    view.group.position.set(layout.positions[i].x, 0, layout.positions[i].z);
    scene.add(view.group);
    return view;
  });
  const tags = createTags(tagHost, projects, hues);

  const frameCallbacks: Array<(nowSec: number, dt: number, visible: Set<number>) => void> = [];
  const replacedCallbacks: Array<(oldView: TreeView, newView: TreeView) => void> = [];
  const beforeRenderCallbacks: Array<(camera: THREE.PerspectiveCamera) => void> = [];
  const clickHandlers: Array<(x: number, y: number) => boolean> = [];

  const quality = createQualityController({ targetFps: targetFpsFor(isPhone), minDensity: 0.25 });
  const budget = glyphBudget(isPhone);
  let counted: number[] = views.map((_, i) => i);
  const applyDensity = (): void => {
    const total = counted.reduce((n, i) => n + views[i].glyphCount, 0);
    const density = densityForBudget(total, budget) * quality.density();
    for (const v of views) v.points.geometry.setDrawRange(0, Math.max(1, Math.floor(v.glyphCount * density)));
  };
  applyDensity();

  const trackTop = (): number => track.getBoundingClientRect().top + window.scrollY;
  const currentTarget = (): number =>
    opts.fixedTarget ?? indexForScroll(window.scrollY, walk.stationCount, trackTop(), track.offsetHeight, window.innerHeight);

  let path = createCameraPath(layout.stations, camera.aspect);
  const alongsFor = (p: CameraPath): number[] => stationAlongs(layout.stations.map((_, k) => p.positionAt(k)), layout.path, trailAlongs);
  let glowStations = alongsFor(path);
  let cam: WalkState = { t: currentTarget(), v: 0 };
  let gaze: GazeState | null = null;
  let bob: BobState = { phase: 0, amp: 0 };
  let dream = 0;
  let lastBob = '';
  let lift: { station: number; cap: number } | null = null;
  let capNow = GLIDE_SPEED;
  let lastUserAt = Number.NEGATIVE_INFINITY;
  let touching = false;
  const traveller = createTraveller({
    now: () => performance.now(),
    raf: (cb) => requestAnimationFrame(cb),
    caf: (id) => cancelAnimationFrame(id),
    scrollY: () => window.scrollY,
    scrollTo: (top) => window.scrollTo({ top, behavior: 'instant' }),
  });
  let snapNext = true;
  const lean = { yaw: 0, pitch: 0 };
  let leanTarget = { yaw: 0, pitch: 0 };
  let last = performance.now();
  let lastInput = last;
  let swayAmplitude = 0;
  let hovered: number | null = null;
  let listLit: number | null = null;
  let lastStation: number | null = null;
  let lastTarget: number | null = null;
  let sizedWidth = -1;
  let sizedHeight = -1;
  let lastDetail: StationDetail = { station: 0, kind: 'opening', id: null };
  const visible = new Set<number>();
  const lastVisible = new Set<number>();
  const facing = new THREE.Vector3();

  const loader = createDetailLoader(async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
  });

  const teardown = new AbortController();
  const requestRender = createRenderQueue(requestAnimationFrame, cancelAnimationFrame, teardown.signal, frame);

  const scrollTopFor = (s: number): number => scrollForIndex(s, walk.stationCount, trackTop(), track.offsetHeight, window.innerHeight);
  const travelTo = (station: number, instant: boolean, durationMs?: number): Promise<boolean> => {
    const s = Math.min(walk.stationCount - 1, Math.max(0, Math.round(station)));
    requestRender();
    if (instant || reducedMotion) {
      traveller.cancel();
      lift = null;
      if (instant) snapNext = true;
      window.scrollTo({ top: scrollTopFor(s), behavior: 'instant' });
      return Promise.resolve(true);
    }
    const duration = durationMs ?? travelDuration(Math.abs(currentTarget() - s));
    lift = { station: s, cap: Math.max(MAX_T_SPEED, (1.5 * Math.abs(cam.t - s)) / (duration / 1000)) };
    return traveller.go(scrollTopFor(s), s, duration);
  };
  const gotoStation = (station: number, instant = false): void => {
    travelTo(station, instant).catch((err: unknown) => console.warn('orchurate: the walk could not travel', err));
  };
  const walkTo = (station: number, durationMs: number): Promise<boolean> => travelTo(station, false, durationMs);

  const settled = new Set<number>();
  const upgrade = async (i: number): Promise<void> => {
    const project = projects[i];
    if (!project || !project.hasDetail || views[i].detailLoaded) return;
    const detail = await loader.load(project.entry.id);
    if (views[i].detailLoaded) return;
    if (!detail) throw new Error(`the detail for ${project.entry.id} is unavailable`);
    const old = views[i];
    const next = createTreeView(project, detail.glyphs, detail.commits, ctx, { anomaly: anomalyFor(project), files: detail.files, births: detail.births, color: hues.get(project.entry.id) });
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
  };
  const tryUpgrade = (i: number | null | undefined): void => {
    if (i === null || i === undefined || settled.has(i)) return;
    settled.add(i);
    upgrade(i).catch((err: unknown) => {
      console.warn(`orchurate: could not load the detail for ${projects[i]?.entry.id}`, err);
      opts.onDetailFailed?.(i, err);
    });
  };

  const loadAllDetails = async (onProgress?: (loaded: number, total: number) => void): Promise<void> => {
    const wanted = projects.map((p, i) => (p.hasDetail ? i : -1)).filter((i) => i >= 0);
    let loaded = 0;
    onProgress?.(0, wanted.length);
    await Promise.all(
      wanted.map(async (i) => {
        settled.add(i);
        try {
          await upgrade(i);
        } catch (err) {
          console.warn(`orchurate: could not load the detail for ${projects[i].entry.id}`, err);
          opts.onDetailFailed?.(i, err);
        }
        loaded += 1;
        onProgress?.(loaded, wanted.length);
      }),
    );
  };

  const indexOfId = (id: string | null): number | null => (id === null ? null : projects.findIndex((p) => p.entry.id === id));

  const projected = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const right = new THREE.Vector3();
  const screenOf = (i: number): ScreenPoint => {
    const v = views[i];
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(Math.max(v.built.radius * 0.8, 0.8));
    projected.set(v.group.position.x, v.built.height * 0.6, v.group.position.z);
    edge.copy(projected).add(right).project(camera);
    projected.project(camera);
    const x = ((projected.x + 1) / 2) * w;
    return {
      x,
      y: ((1 - projected.y) / 2) * h,
      r: Math.abs(((edge.x + 1) / 2) * w - x),
      visible: projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1,
    };
  };

  const tagAt = { x: 0, y: 0 };
  const updateTags = (w: number, h: number): void => {
    const insets = tagInsets(w);
    const atOpening = cam.t < 0.5;
    const atClearing = cam.t > walk.stationCount - 1.5;
    views.forEach((v, i) => {
      projected.set(v.group.position.x, v.built.height + 0.8, v.group.position.z).project(camera);
      const near = atClearing || Math.abs(walk.stationOf[i] - cam.t) < TAG_RANGE;
      const onScreen = projected.z < 1 && Math.abs(projected.x) < 1.1 && Math.abs(projected.y) < 1.1;
      clampToSafe(((projected.x + 1) / 2) * w, ((1 - projected.y) / 2) * h, w, h, insets, tagAt);
      placeTag(tags[i], tagAt.x, tagAt.y, !atOpening && near && onScreen);
    });
  };

  const hits: HitCandidate[] = views.map((v) => ({ id: v.id, x: 0, y: 0, r: 0, depth: 0, behind: true }));
  const candidates = (w: number, h: number): HitCandidate[] => {
    views.forEach((v, i) => {
      const hit = hits[i];
      projected.set(v.group.position.x, v.built.height * 0.55, v.group.position.z);
      edge.set(projected.x + Math.max(v.built.radius, 0.8), projected.y, projected.z);
      hit.depth = projected.distanceTo(camera.position);
      projected.project(camera);
      hit.behind = projected.z > 1;
      if (hit.behind) return;
      edge.project(camera);
      hit.x = ((projected.x + 1) / 2) * w;
      hit.y = ((1 - projected.y) / 2) * h;
      hit.r = Math.abs(((edge.x + 1) / 2) * w - hit.x) * 1.1;
    });
    return hits;
  };

  const setHovered = (index: number | null): void => {
    if (index === hovered) return;
    if (hovered !== null && hovered !== listLit) setHighlight(views[hovered], false);
    hovered = index;
    if (hovered !== null) setHighlight(views[hovered], true);
    canvas.style.cursor = hovered === null ? '' : 'pointer';
    window.dispatchEvent(new CustomEvent('orchard:hover', { detail: { id: hovered === null ? null : views[hovered].id } }));
    requestRender();
  };

  const reportStation = (): void => {
    const station = settledStation(cam.t, lastStation, walk);
    if (station === lastStation) return;
    const first = lastStation === null;
    lastStation = station;
    const kind = stationKind(station, walk);
    const projectIndex = walk.projectAt[station];
    document.body.dataset.station = String(station);
    document.body.dataset.walk = kind;
    if (reducedMotion && !first) {
      restartStationFade(canvas);
    }
    lastDetail = { station, kind, id: projectIndex === null ? null : projects[projectIndex].entry.id };
    window.dispatchEvent(new CustomEvent<StationDetail>('orchard:station', { detail: lastDetail }));
  };

  function frame(now: number): void {
    const dt = frameDt(now - last);
    last = now;
    if (canvasHost.clientWidth !== sizedWidth || canvasHost.clientHeight !== sizedHeight) resize();
    const target = currentTarget();
    lastTarget = target;
    if (lift && (Math.abs(cam.t - lift.station) < 0.05 || (!traveller.running() && Math.abs(target - lift.station) > 0.05))) lift = null;
    const before = path.positionAt(cam.t);
    const strolling = document.body.hasAttribute('data-strolling');
    if (reducedMotion || snapNext) {
      capNow = strolling ? MAX_T_SPEED : GLIDE_SPEED;
      cam = { t: target, v: 0 };
    } else {
      capNow = stepCap(capNow, strolling ? lift?.cap ?? MAX_T_SPEED : Math.max(GLIDE_SPEED, lift?.cap ?? 0), dt);
      cam = stepWalk(cam, target, dt, capNow, strolling ? SPRING_RATE : GLIDE_RATE);
    }
    uAlong.value = walkerAlong(reducedMotion ? Math.round(cam.t) : cam.t, glowStations);
    swayAmplitude = reducedMotion ? 0 : stepSway(swayAmplitude, now - lastInput > IDLE_MS, dt);
    const sway = swayAmplitude * Math.sin((now / 1000) * 0.15);
    const k = 1 - Math.exp(-dt * LEAN_RATE);
    lean.yaw += (leanTarget.yaw - lean.yaw) * k;
    lean.pitch += (leanTarget.pitch - lean.pitch) * k;

    const pose = path.poseAt(reducedMotion ? Math.round(cam.t) : cam.t, strolling);
    const wanted = directionOf(pose.position, pose.lookAt);
    gaze = reducedMotion || snapNext || gaze === null ? { dir: wanted, v: [0, 0, 0] } : stepGaze(gaze, wanted, dt);
    snapNext = false;
    const body = document.body;
    const dialogOpen = document.querySelector('dialog[open]') !== null;
    const busy = traveller.running() || dialogOpen || strolling || body.hasAttribute('data-growing') || body.hasAttribute('data-intro');
    dream = reducedMotion ? 0 : stepDaydream(dream, daydreamWanted(now - lastInput, busy), dt);
    const drift = daydreamLean(dream, now / 1000);
    const look = leanDirection(gaze.dir, lean.yaw + sway * SWAY_YAW + drift.yaw, lean.pitch + drift.pitch);
    camera.position.set(...pose.position);
    camera.lookAt(pose.position[0] + look[0], pose.position[1] + look[1], pose.position[2] + look[2]);
    if (!reducedMotion) {
      const after = path.positionAt(cam.t);
      const moved = Math.hypot(after[0] - before[0], after[1] - before[1], after[2] - before[2]);
      bob = stepBob(bob, moved, dt, strolling && path.walking(cam.t));
      const offset = bobOffset(bob, isPhone ? PHONE_BOB_HEIGHT : BOB_HEIGHT);
      camera.position.y += offset.y;
      camera.rotateZ(offset.roll);
      const shown = bob.amp < 0.005 ? '0' : bob.amp.toFixed(2);
      if (shown !== lastBob) {
        lastBob = shown;
        document.body.dataset.bob = shown;
      }
    }
    if (!reducedMotion) {
      const rest = restStation({ now, lastUserAt, touching, travelling: traveller.running(), dialogOpen, target });
      if (rest !== null) gotoStation(rest);
    }
    reportStation();

    const near = nearestStation(cam.t, walk);
    tryUpgrade(walk.projectAt[near]);
    tryUpgrade(walk.projectAt[Math.min(walk.stationCount - 1, near + 1)]);

    const atClearing = cam.t > walk.stationCount - 1.5;
    visible.clear();
    let changed = false;
    for (let i = 0; i < views.length; i++) {
      if (!atClearing && Math.abs(walk.stationOf[i] - cam.t) >= VISIBLE_RANGE) continue;
      visible.add(i);
      if (!lastVisible.has(i)) changed = true;
    }
    if (changed || visible.size !== lastVisible.size) {
      lastVisible.clear();
      visible.forEach((i) => lastVisible.add(i));
      counted = visible.size ? [...visible] : views.map((_, i) => i);
      applyDensity();
    }
    if (!reducedMotion) frameCallbacks.forEach((cb) => cb(now / 1000, dt, visible));

    if (isPhone) applyPhoneDetail(views, camera.position, PHONE_DETAIL_RANGES, camera.getWorldDirection(facing));
    beforeRenderCallbacks.forEach((cb) => cb(camera));
    updateTags(canvasHost.clientWidth, canvasHost.clientHeight);
    renderer.render(scene, camera);
    const calls = String(renderer.info.render.calls);
    if (document.body.dataset.drawCalls !== calls) document.body.dataset.drawCalls = calls;
    if (!reducedMotion && quality.tick(now)) applyDensity();
  }

  const resize = (): void => {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    if (w === sizedWidth && h === sizedHeight) return;
    sizedWidth = w;
    sizedHeight = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    path = createCameraPath(layout.stations, camera.aspect);
    glowStations = alongsFor(path);
    ctx.uScale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y * 0.5;
    const heading = traveller.station();
    if (traveller.running() && heading !== null) traveller.retarget(scrollTopFor(heading));
    else if (lastTarget !== null) window.scrollTo({ top: scrollTopFor(Math.round(lastTarget)), behavior: 'instant' });
    requestRender();
  };
  resize();

  let pageVisible = !document.hidden;
  let trackVisible = true;
  const updateLoop = (): void => renderer.setAnimationLoop(pageVisible && trackVisible && !reducedMotion ? frame : null);
  watchViewport({ doc: document, ResizeObserver, IntersectionObserver }, canvasHost, track, teardown.signal, {
    resize,
    pageVisible: (visible) => {
      pageVisible = visible;
      updateLoop();
    },
    trackVisible: (visible) => {
      trackVisible = visible;
      updateLoop();
    },
  });

  const markInput = (): void => {
    lastInput = performance.now();
    if (reducedMotion) requestRender();
  };

  let dragX: number | null = null;
  let dragged = false;
  canvas.addEventListener('pointerdown', (e) => {
    dragX = e.clientX;
    dragged = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    markInput();
    const rect = canvas.getBoundingClientRect();
    if (finePointer && !reducedMotion) {
      leanTarget = pointerLean(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * 2 - 1);
    }
    if (dragX !== null && e.buttons) {
      const dx = e.clientX - dragX;
      if (Math.abs(dx) > 3) dragged = true;
      window.scrollBy(0, -dx * 2);
      dragX = e.clientX;
      return;
    }
    setHovered(indexOfId(hitTest(e.clientX - rect.left, e.clientY - rect.top, candidates(rect.width, rect.height))));
  });
  canvas.addEventListener('pointerleave', () => {
    leanTarget = { yaw: 0, pitch: 0 };
    setHovered(null);
  });
  canvas.addEventListener('click', (e) => {
    if (dragged) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const handler of clickHandlers) if (handler(x, y)) return;
    const id = hitTest(x, y, candidates(rect.width, rect.height));
    if (id) window.dispatchEvent(new CustomEvent('orchard:open', { detail: { id } }));
  });

  bindWindow(window, teardown.signal, {
    scroll: () => {
      markInput();
      traveller.noticeScroll();
      if (!traveller.running()) lastUserAt = performance.now();
    },
    wheel: (e) => {
      markInput();
      if (e.ctrlKey) return;
      traveller.cancel();
      lastUserAt = performance.now();
    },
    interrupt: () => {
      markInput();
      traveller.cancel();
    },
    touchStart: () => {
      markInput();
      touching = true;
      traveller.cancel();
    },
    touchEnd: () => {
      touching = false;
      lastUserAt = performance.now();
    },
    pointerUp: () => {
      dragX = null;
    },
    keydown: (e) => {
      markInput();
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (document.querySelector('dialog[open]') || isTyping(e.target)) return;
      const rect = track.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      const step = walkStep(e.key);
      if (step === null) {
        if (keyInterrupts(e) && digitIndex(e) === null) traveller.cancel();
        return;
      }
      e.preventDefault();
      gotoStation(stepFrom(traveller.station() ?? lastStation ?? nearestStation(cam.t, walk), step, walk));
    },
    jump: ({ index }) => {
      markInput();
      const station = walk.stationOf[index];
      if (station > 0) gotoStation(station);
    },
    goto: ({ station, instant }) => {
      markInput();
      gotoStation(station, instant === true);
    },
    focus: ({ id, instant }) => {
      const index = indexOfId(id);
      if (index === null || index < 0) return;
      tryUpgrade(index);
      gotoStation(walk.stationOf[index], instant === true);
    },
    highlight: ({ id }) => {
      const index = indexOfId(id);
      if (listLit !== null && listLit !== hovered) setHighlight(views[listLit], false);
      listLit = index !== null && index >= 0 ? index : null;
      if (listLit !== null) setHighlight(views[listLit], true);
      requestRender();
    },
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
    layout,
    walk,
    hues,
    isPhone,
    reducedMotion,
    requestRender,
    cameraT: () => cam.t,
    density: () => quality.density(),
    screenOf,
    gotoStation,
    walkTo,
    currentStation: () => lastDetail,
    stationReported: () => lastStation !== null,
    loadAllDetails,
    onFrame: (cb) => frameCallbacks.push(cb),
    onBeforeRender: (cb) => beforeRenderCallbacks.push(cb),
    onViewReplaced: (cb) => replacedCallbacks.push(cb),
    addClickHandler: (fn) => clickHandlers.push(fn),
    dispose: () => {
      traveller.cancel();
      teardown.abort();
      renderer.setAnimationLoop(null);
    },
  };
}

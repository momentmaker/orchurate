import * as THREE from 'three';
import { markAnomalyFound } from '../ui/anomaly-store';
import { revealAnomalyUnlocks } from '../ui/anomaly-ui';
import { anomalyHit } from './anomaly';
import { atmosphereFor, moonPhaseName } from './atmosphere';
import { createAtmosphereView, FOREST_MARGIN } from './atmosphere-view';
import { createDelights } from './delights-view';
import { createShootingStar } from './shooting-star';
import { playIntro } from './intro-view';
import { createGrowController } from './grow-view';
import { createMarkers } from './markers-view';
import { nearestSeed } from './nursery';
import { createNursery } from './nursery-view';
import { moteShare, weatherDensity, weatherFor } from './weather';
import { createWeatherView } from './weather-view';
import type { OrchardHandle } from './scene';
import { initBirthdays } from '../ui/birthdays';
import { initCaption } from '../ui/caption';
import { initCaptureMenu } from '../ui/capture-menu';
import { initTrail } from '../ui/trail';
import { initUrlFollow } from '../ui/url-follow';
import { initStroll } from '../ui/stroll';
import { keyInterrupts } from '../ui/interrupt-keys';
import { createSoundEngine } from '../sound/engine';
import { voiceMix, type VoiceLevel } from '../sound/voice';
import { initSoundToggle } from '../ui/sound-toggle';

export interface ExtrasOptions {
  now: () => Date;
  capture?: boolean;
  landing?: boolean;
}

const RECHECK_MS = 60_000;

function attachAtmosphere(handle: OrchardHandle, now: () => Date): void {
  const view = createAtmosphereView(handle.scene, handle.ctx, handle.isPhone, handle.layout.outerRadius + FOREST_MARGIN);
  const weather = createWeatherView(handle.scene, handle.ctx, handle.isPhone, handle.reducedMotion);
  const update = (): void => {
    const atm = atmosphereFor(now());
    view.apply(atm);
    const kind = weatherFor(atm.season, atm.phase);
    weather.apply(kind, moteShare(kind, atm.phase, handle.reducedMotion));
    document.body.dataset.sky = atm.phase;
    const facts = document.getElementById('sky-facts');
    if (facts) facts.textContent = `the sky tonight: ${moonPhaseName(atm.moon.phase)}`;
    handle.requestRender();
  };
  update();
  window.setInterval(update, RECHECK_MS);
  let density = 1;
  handle.onBeforeRender((camera) => {
    view.follow(camera.position.x, camera.position.z);
    if (handle.reducedMotion) weather.update(0, 0, camera.position.x, camera.position.z);
    if (handle.density() !== density) {
      density = handle.density();
      view.setDensity(density);
      weather.setDensity(weatherDensity(density));
    }
  });
  handle.onFrame((nowSec, dt) => {
    view.animate(nowSec);
    weather.update(dt, nowSec, handle.camera.position.x, handle.camera.position.z);
  });
}

function attachAnomaly(handle: OrchardHandle): void {
  const anomaly = handle.overview.anomaly;
  if (!anomaly) return;
  const index = handle.overview.projects.findIndex((p) => p.entry.id === anomaly.projectId);
  if (index < 0) return;
  const v = new THREE.Vector3();
  handle.addClickHandler((x, y) => {
    const view = handle.views[index];
    const local = view.anomalyPosition;
    if (!local) return false;
    v.set(local[0] + view.group.position.x, local[1], local[2] + view.group.position.z).project(handle.camera);
    const rect = handle.renderer.domElement.getBoundingClientRect();
    const projected = { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, visible: v.z < 1 };
    if (!anomalyHit({ x, y }, projected, handle.walk.stationOf[index], handle.cameraT())) return false;
    markAnomalyFound(new Date());
    revealAnomalyUnlocks(document);
    window.dispatchEvent(new CustomEvent('orchard:anomaly'));
    document.querySelector<HTMLDialogElement>('#anomaly-panel')?.showModal();
    return true;
  });
}

function attachNursery(handle: OrchardHandle, now: () => Date): void {
  if (handle.overview.guestbook.length === 0) return;
  const nursery = createNursery(handle.scene, handle.ctx, handle.overview.guestbook, now());
  const tag = document.createElement('span');
  tag.className = 'tag seed-tag';
  tag.hidden = true;
  handle.canvasHost.parentElement?.appendChild(tag);
  const v = new THREE.Vector3();
  const seedAt = (x: number, y: number): number | null => {
    const rect = handle.renderer.domElement.getBoundingClientRect();
    const projected = nursery.centers.map(([cx, cy, cz]) => {
      v.set(cx, cy, cz).project(handle.camera);
      return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, visible: v.z < 1 };
    });
    const index = nearestSeed({ x, y }, projected);
    if (index === null) {
      tag.hidden = true;
      return null;
    }
    const seed = nursery.seeds[index];
    tag.textContent = `@${seed.author}: ${seed.text}`;
    tag.style.transform = `translate(${Math.round(projected[index].x)}px, ${Math.round(projected[index].y)}px) translate(-50%, -120%)`;
    tag.hidden = false;
    return index;
  };
  handle.addClickHandler((x, y) => seedAt(x, y) !== null);
  handle.renderer.domElement.addEventListener('pointermove', (e) => {
    if (e.buttons) {
      tag.hidden = true;
      return;
    }
    const rect = handle.renderer.domElement.getBoundingClientRect();
    seedAt(e.clientX - rect.left, e.clientY - rect.top);
  });
  window.addEventListener('scroll', () => {
    tag.hidden = true;
  }, { passive: true });
  let density = handle.density();
  handle.onBeforeRender(() => {
    if (handle.density() === density) return;
    density = handle.density();
    nursery.setDensity(density);
  });
  handle.requestRender();
}

function voiceLevels(handle: OrchardHandle): VoiceLevel[] {
  const width = Math.max(1, handle.canvasHost.clientWidth);
  const xs = handle.views.map((_, i) => (handle.screenOf(i).x / width) * 2 - 1);
  return voiceMix(handle.cameraT(), handle.walk.stationOf, handle.walk.stationCount, xs);
}

function attachGrow(handle: OrchardHandle, now: () => Date): void {
  const button = document.getElementById('grow-button');
  if (!button) return;
  const grow = createGrowController(handle, now, document.getElementById('grow-status'));
  button.addEventListener('click', () => {
    if (grow.running()) {
      grow.stop();
      return;
    }
    grow.start().catch((err: unknown) => {
      console.warn('orchurate: Watch it grow could not start', err);
      grow.stop();
    });
  });
  const cancel = (e: Event): void => {
    if (!grow.running()) return;
    const onButton = button.contains(e.target as Node | null);
    const key = e instanceof KeyboardEvent ? e : null;
    if (key && !keyInterrupts(key)) return;
    const activating = key !== null && (key.key === 'Enter' || key.key === ' ');
    if (onButton && (!key || activating)) return;
    grow.stop();
  };
  for (const name of ['wheel', 'touchstart', 'keydown', 'pointerdown']) document.addEventListener(name, cancel, { capture: true, passive: true });
}

function attachDelights(handle: OrchardHandle, now: () => Date): void {
  const delights = createDelights(handle, now);
  document.body.dataset.delights = 'on';
  const update = (): void => delights.setPhase(atmosphereFor(now()).phase);
  update();
  window.setInterval(update, RECHECK_MS);
  handle.onFrame((nowSec) => delights.animate(nowSec));
}

export function attachExtras(handle: OrchardHandle, options: ExtrasOptions): void {
  attachAtmosphere(handle, options.now);
  createMarkers(handle.scene, handle.ctx, handle.layout, handle.overview.projects, !options.capture);
  attachNursery(handle, options.now);
  if (options.capture) return;
  attachDelights(handle, options.now);
  createShootingStar(handle, options.now);
  playIntro(handle, options.now, options.landing === true);
  initCaptureMenu(handle, options.now);
  initCaption(handle, options.now);
  initBirthdays(handle, options.now);
  initTrail(handle);
  initUrlFollow(handle);
  initStroll(handle);
  attachAnomaly(handle);
  initSoundToggle(createSoundEngine(window, { projects: handle.overview.projects, now: options.now, mix: () => voiceLevels(handle) }));
  attachGrow(handle, options.now);
}

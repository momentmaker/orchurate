import type * as THREE from 'three';
import { fileBirths, glyphBirthDays, GROW_SECONDS, growClock, growStills, growWindow, NOT_GROWING, plantedAt, segmentBirthDays, toDays, type GrowWindow } from './growth';
import type { OrchardHandle } from './scene';
import { restartStationFade } from './station-fade';
import { monthLabel } from './timeline';
import { setBirths, type TreeView } from './tree-view';

const STILL_MS = 1200;

export interface GrowController {
  start(): Promise<void>;
  stop(): void;
  running(): boolean;
}

function fileCount(filesLength: number, glyphFiles: number[]): number {
  let count = filesLength;
  for (const f of glyphFiles) if (f + 1 > count) count = f + 1;
  return count;
}

export interface PreparedGrowth {
  window: GrowWindow;
  adopt(view: TreeView, index: number): void;
  restore(): void;
}

export function prepareGrowth(handle: OrchardHandle, now: () => Date): PreparedGrowth {
  const window_ = growWindow(handle.overview.projects, now());
  const hidden: THREE.Object3D[] = [];
  const adopt = (view: TreeView, index: number): void => {
    const project = handle.overview.projects[index];
    if (!project) return;
    const planted = plantedAt(project, window_);
    const births = fileBirths(fileCount(view.files.length, view.glyphFiles), planted, view.births, view.commits);
    setBirths(view, glyphBirthDays(view.glyphFiles, births, planted), segmentBirthDays(view.built.segmentFiles, births, planted));
    view.group.children.forEach((child) => {
      if (child !== view.points && child !== view.branches && child.visible) {
        child.visible = false;
        hidden.push(child);
      }
    });
  };
  handle.views.forEach((view, index) => adopt(view, index));
  return {
    window: window_,
    adopt,
    restore: (): void => {
      hidden.forEach((o) => (o.visible = true));
      hidden.length = 0;
    },
  };
}

export function createGrowController(handle: OrchardHandle, now: () => Date, status: HTMLElement | null): GrowController {
  let active = false;
  let run = 0;
  let frame: number | null = null;
  let timer: number | null = null;
  let growth: PreparedGrowth | null = null;
  const body = document.body;
  const canvas = handle.renderer.domElement;
  const say = (text: string): void => {
    if (status) status.textContent = text;
  };

  const finish = (): void => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (timer !== null) window.clearTimeout(timer);
    frame = null;
    timer = null;
    handle.ctx.uGrow.value = NOT_GROWING;
    growth?.restore();
    growth = null;
    active = false;
    body.removeAttribute('data-growing');
    say('');
    handle.requestRender();
  };

  const sprouts = (clock: number, sprouted: Set<number>, window_: GrowWindow): void => {
    handle.overview.projects.forEach((p, index) => {
      if (!sprouted.has(index) && plantedAt(p, window_) <= clock) {
        sprouted.add(index);
        window.dispatchEvent(new CustomEvent('orchard:sprout', { detail: { index } }));
      }
    });
  };

  return {
    running: () => active,
    stop: () => {
      if (active) finish();
    },
    async start(): Promise<void> {
      if (active) return;
      active = true;
      const mine = ++run;
      const current = (): boolean => active && mine === run;
      body.setAttribute('data-growing', '');
      handle.gotoStation(handle.walk.stationCount - 1, true);
      say('Gathering the trees…');
      await handle.loadAllDetails((loaded, total) => {
        if (current()) say(`Gathering the trees ${loaded} / ${total}…`);
      });
      if (!current()) return;
      growth = prepareGrowth(handle, now);
      const window_ = growth.window;
      const sprouted = new Set<number>();
      if (handle.reducedMotion) {
        const stills = growStills(window_);
        const show = (k: number): void => {
          if (!current()) return;
          if (k >= stills.length) {
            finish();
            return;
          }
          handle.ctx.uGrow.value = toDays(stills[k]);
          say(monthLabel(stills[k]));
          sprouts(stills[k], sprouted, window_);
          restartStationFade(canvas);
          handle.requestRender();
          timer = window.setTimeout(() => show(k + 1), STILL_MS);
        };
        show(0);
        return;
      }
      const began = performance.now();
      const tick = (t: number): void => {
        if (!current()) return;
        const elapsed = (t - began) / 1000;
        const clock = growClock(elapsed, window_);
        handle.ctx.uGrow.value = toDays(clock);
        say(monthLabel(clock));
        sprouts(clock, sprouted, window_);
        if (elapsed >= GROW_SECONDS + 1) finish();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
  };
}

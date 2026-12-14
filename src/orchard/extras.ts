import { atmosphereFor } from './atmosphere';
import { createAtmosphereView } from './atmosphere-view';
import type { OrchardHandle } from './scene';
import { initCaptureMenu } from '../ui/capture-menu';

export interface ExtrasOptions {
  now: () => Date;
  capture?: boolean;
}

const RECHECK_MS = 60_000;

function attachAtmosphere(handle: OrchardHandle, now: () => Date): void {
  const view = createAtmosphereView(handle.scene, handle.ctx, handle.isPhone);
  const update = (): void => {
    const atm = atmosphereFor(now());
    view.apply(atm);
    document.body.dataset.sky = atm.phase;
    handle.requestRender();
  };
  update();
  window.setInterval(update, RECHECK_MS);
  let density = 1;
  handle.onBeforeRender((cameraX) => {
    view.follow(cameraX);
    if (handle.density() !== density) {
      density = handle.density();
      view.setDensity(density);
    }
  });
  handle.onFrame((nowSec) => view.animate(nowSec));
}

export function attachExtras(handle: OrchardHandle, options: ExtrasOptions): void {
  attachAtmosphere(handle, options.now);
  if (options.capture) return;
  initCaptureMenu(handle, options.now);
}

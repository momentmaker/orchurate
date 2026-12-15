import { prepareGrowth } from './grow-view';
import { growClock, NOT_GROWING, toDays } from './growth';
import { grownBefore, INTRO_MS, introWanted, markGrown } from './intro';
import type { OrchardHandle } from './scene';

const ENDERS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function playIntro(handle: OrchardHandle, now: () => Date, landing: boolean): void {
  const storage = sessionStore();
  if (!introWanted({ reducedMotion: handle.reducedMotion, landing, grownBefore: grownBefore(storage) })) return;
  const body = document.body;
  const growth = prepareGrowth(handle, now);
  let running = true;
  let frame: number | null = null;
  const end = (): void => {
    if (!running) return;
    running = false;
    if (frame !== null) cancelAnimationFrame(frame);
    for (const name of ENDERS) document.removeEventListener(name, end, { capture: true });
    handle.ctx.uGrow.value = NOT_GROWING;
    growth.restore();
    body.removeAttribute('data-intro');
    handle.requestRender();
  };
  handle.onViewReplaced((_old, next) => {
    if (running) growth.adopt(next, handle.views.indexOf(next));
  });
  for (const name of ENDERS) document.addEventListener(name, end, { capture: true, passive: true });
  body.setAttribute('data-intro', '');
  const seconds = INTRO_MS / 1000;
  let began: number | null = null;
  const tick = (t: number): void => {
    if (!running) return;
    if (began === null) {
      began = t;
      markGrown(storage);
    }
    const elapsed = (t - began) / 1000;
    handle.ctx.uGrow.value = toDays(growClock(elapsed, growth.window, seconds));
    if (elapsed >= seconds) end();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

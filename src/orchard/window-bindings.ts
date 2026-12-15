export interface WindowHandlers {
  scroll(): void;
  wheel(e: WheelEvent): void;
  interrupt(): void;
  touchStart(): void;
  touchEnd(): void;
  pointerUp(): void;
  keydown(e: KeyboardEvent): void;
  jump(detail: { index: number }): void;
  goto(detail: { station: number; instant?: boolean }): void;
  focus(detail: { id: string; instant?: boolean }): void;
  highlight(detail: { id: string | null }): void;
}

export function bindWindow(win: EventTarget, signal: AbortSignal, h: WindowHandlers): void {
  const early = { capture: true, passive: true, signal };
  const detailOf = <T>(fn: (detail: T) => void) => (e: Event): void => fn((e as CustomEvent<T>).detail);
  win.addEventListener('scroll', () => h.scroll(), { passive: true, signal });
  win.addEventListener('wheel', (e) => h.wheel(e as WheelEvent), early);
  win.addEventListener('touchstart', () => h.touchStart(), early);
  win.addEventListener('touchend', () => h.touchEnd(), { passive: true, signal });
  win.addEventListener('touchcancel', () => h.touchEnd(), { passive: true, signal });
  win.addEventListener('pointerdown', () => h.interrupt(), early);
  win.addEventListener('pointerup', () => h.pointerUp(), { signal });
  win.addEventListener('keydown', (e) => h.keydown(e as KeyboardEvent), { signal });
  win.addEventListener('orchard:jump', detailOf(h.jump), { signal });
  win.addEventListener('orchard:goto', detailOf(h.goto), { signal });
  win.addEventListener('orchard:focus', detailOf(h.focus), { signal });
  win.addEventListener('orchard:highlight', detailOf(h.highlight), { signal });
}

export interface ViewportHandlers {
  resize(): void;
  pageVisible(visible: boolean): void;
  trackVisible(visible: boolean): void;
}

export interface ViewportEnv {
  doc: EventTarget & { hidden: boolean };
  ResizeObserver: typeof ResizeObserver;
  IntersectionObserver: typeof IntersectionObserver;
}

export function watchViewport(env: ViewportEnv, canvasHost: Element, track: Element, signal: AbortSignal, h: ViewportHandlers): void {
  const resizer = new env.ResizeObserver(() => h.resize());
  resizer.observe(canvasHost);
  const tracker = new env.IntersectionObserver(([entry]) => h.trackVisible(entry.isIntersecting));
  tracker.observe(track);
  env.doc.addEventListener('visibilitychange', () => h.pageVisible(!env.doc.hidden), { signal });
  signal.addEventListener('abort', () => {
    resizer.disconnect();
    tracker.disconnect();
  });
}

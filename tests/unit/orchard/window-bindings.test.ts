import { describe, expect, it, vi } from 'vitest';
import {
  bindWindow, watchViewport, type ViewportEnv, type ViewportHandlers, type WindowHandlers,
} from '../../../src/orchard/window-bindings';

const EVENTS = ['scroll', 'wheel', 'touchstart', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'keydown', 'orchard:jump', 'orchard:goto', 'orchard:focus', 'orchard:highlight'];

function spyHandlers(): WindowHandlers {
  return {
    scroll: vi.fn(),
    wheel: vi.fn(),
    interrupt: vi.fn(),
    touchStart: vi.fn(),
    touchEnd: vi.fn(),
    pointerUp: vi.fn(),
    keydown: vi.fn(),
    jump: vi.fn(),
    goto: vi.fn(),
    focus: vi.fn(),
    highlight: vi.fn(),
  };
}

const fire = (target: EventTarget): void => {
  for (const type of EVENTS) target.dispatchEvent(new CustomEvent(type, { detail: { index: 0, station: 0, id: 'kept' } }));
};

const callCount = (h: WindowHandlers): number => Object.values(h).reduce((n, fn) => n + vi.mocked(fn).mock.calls.length, 0);

describe('bindWindow', () => {
  it('routes every scene event on the window to its handler', () => {
    // #given
    const target = new EventTarget();
    const handlers = spyHandlers();
    bindWindow(target, new AbortController().signal, handlers);

    // #when
    fire(target);

    // #then
    expect(handlers.interrupt).toHaveBeenCalledTimes(1);
    expect(handlers.goto).toHaveBeenCalledWith({ index: 0, station: 0, id: 'kept' });
    expect(callCount(handlers)).toBe(EVENTS.length);
  });

  it('reports a finger landing and lifting', () => {
    // #given
    const calls: string[] = [];
    const target = new EventTarget();
    bindWindow(target, new AbortController().signal, {
      ...spyHandlers(),
      touchStart: () => calls.push('start'),
      touchEnd: () => calls.push('end'),
    });

    // #when
    target.dispatchEvent(new Event('touchstart'));
    target.dispatchEvent(new Event('touchend'));
    target.dispatchEvent(new Event('touchcancel'));

    // #then
    expect(calls).toEqual(['start', 'end', 'end']);
  });

  it('stops listening once the scene is disposed', () => {
    // #given
    const target = new EventTarget();
    const handlers = spyHandlers();
    const controller = new AbortController();
    bindWindow(target, controller.signal, handlers);

    // #when
    controller.abort();
    fire(target);

    // #then
    expect(callCount(handlers)).toBe(0);
  });

  it('registers every listener with the dispose signal', () => {
    // #given
    const add = vi.fn();
    const signal = new AbortController().signal;

    // #when
    bindWindow({ addEventListener: add } as unknown as EventTarget, signal, spyHandlers());

    // #then
    expect(add.mock.calls.map(([type]) => type).sort()).toEqual([...EVENTS].sort());
    expect(add.mock.calls.every(([, , options]) => options.signal === signal)).toBe(true);
  });
});

class FakeObserver {
  static made: FakeObserver[] = [];
  observed: unknown[] = [];
  disconnected = false;
  constructor(readonly callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
    FakeObserver.made.push(this);
  }
  observe(target: unknown): void {
    this.observed.push(target);
  }
  disconnect(): void {
    this.disconnected = true;
  }
}

function createViewportHarness() {
  FakeObserver.made = [];
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const handlers: ViewportHandlers = { resize: vi.fn(), pageVisible: vi.fn(), trackVisible: vi.fn() };
  const controller = new AbortController();
  const canvasHost = {};
  const track = {};
  watchViewport(
    { doc, ResizeObserver: FakeObserver, IntersectionObserver: FakeObserver } as unknown as ViewportEnv,
    canvasHost as Element,
    track as Element,
    controller.signal,
    handlers,
  );
  const [resizer, tracker] = FakeObserver.made;
  return { doc, handlers, controller, canvasHost, track, resizer, tracker };
}

describe('watchViewport', () => {
  it('watches the canvas size, the track and the page visibility', () => {
    // #given
    const h = createViewportHarness();

    // #when
    h.resizer.callback([]);
    h.tracker.callback([{ isIntersecting: false }]);
    h.doc.hidden = true;
    h.doc.dispatchEvent(new Event('visibilitychange'));

    // #then
    expect(h.resizer.observed).toEqual([h.canvasHost]);
    expect(h.tracker.observed).toEqual([h.track]);
    expect(vi.mocked(h.handlers.resize).mock.calls).toHaveLength(1);
    expect(h.handlers.trackVisible).toHaveBeenCalledWith(false);
    expect(h.handlers.pageVisible).toHaveBeenCalledWith(false);
  });

  it('stops listening for visibility once the scene is disposed', () => {
    // #given
    const h = createViewportHarness();

    // #when
    h.controller.abort();
    h.doc.dispatchEvent(new Event('visibilitychange'));

    // #then
    expect(h.handlers.pageVisible).not.toHaveBeenCalled();
  });

  it('disconnects both observers once the scene is disposed', () => {
    // #given
    const h = createViewportHarness();

    // #when
    h.controller.abort();

    // #then
    expect([h.resizer.disconnected, h.tracker.disconnected]).toEqual([true, true]);
  });
});

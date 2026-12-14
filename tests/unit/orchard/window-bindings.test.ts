import { describe, expect, it, vi } from 'vitest';
import { bindWindow, type WindowHandlers } from '../../../src/orchard/window-bindings';

const EVENTS = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'pointerup', 'keydown', 'orchard:jump', 'orchard:goto', 'orchard:focus', 'orchard:highlight'];

function spyHandlers(): WindowHandlers {
  return {
    scroll: vi.fn(),
    wheel: vi.fn(),
    interrupt: vi.fn(),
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
    expect(handlers.interrupt).toHaveBeenCalledTimes(2);
    expect(handlers.goto).toHaveBeenCalledWith({ index: 0, station: 0, id: 'kept' });
    expect(callCount(handlers)).toBe(EVENTS.length);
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

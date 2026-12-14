import { describe, expect, it, vi } from 'vitest';
import { createRenderQueue } from '../../../src/orchard/render-queue';

function createQueueHarness() {
  const callbacks = new Map<number, (now: number) => void>();
  let nextId = 1;
  const raf = (cb: (now: number) => void): number => {
    callbacks.set(nextId, cb);
    return nextId++;
  };
  const caf = (id: number): void => void callbacks.delete(id);
  const frame = vi.fn();
  const controller = new AbortController();
  const requestRender = createRenderQueue(raf, caf, controller.signal, frame);
  const flush = (now: number): void => {
    const due = [...callbacks.values()];
    callbacks.clear();
    due.forEach((cb) => cb(now));
  };
  return { requestRender, frame, controller, callbacks, flush, rafCount: () => nextId - 1 };
}

describe('createRenderQueue', () => {
  it('renders once for any number of requests before the next frame', () => {
    // #given
    const h = createQueueHarness();

    // #when
    h.requestRender();
    h.requestRender();
    h.flush(16);

    // #then
    expect(h.frame.mock.calls).toEqual([[16]]);
  });

  it('cancels a queued frame when the scene is disposed', () => {
    // #given
    const h = createQueueHarness();
    h.requestRender();

    // #when
    h.controller.abort();
    h.flush(16);

    // #then
    expect(h.callbacks.size).toBe(0);
    expect(h.frame).not.toHaveBeenCalled();
  });

  it('never queues a frame after the scene is disposed', () => {
    // #given
    const h = createQueueHarness();
    h.controller.abort();

    // #when
    h.requestRender();

    // #then
    expect(h.rafCount()).toBe(0);
  });
});

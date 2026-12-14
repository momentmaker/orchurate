import { describe, expect, it, vi } from 'vitest';
import { initCaptureMenu } from '../../../src/ui/capture-menu';
import type { OrchardHandle } from '../../../src/orchard/scene';

describe('initCaptureMenu', () => {
  it('clears busy and reports failure when the clock throws', async () => {
    // #given
    const attrs = new Map<string, string>();
    const status = { textContent: '' };
    const item = Object.assign(new EventTarget(), { dataset: { capture: 'text' } });
    const menu = {
      hidden: true,
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
      querySelectorAll: () => [item],
    };
    const button = Object.assign(new EventTarget(), { setAttribute: () => {} });
    const elements: Record<string, unknown> = { 'capture-button': button, 'capture-menu': menu, 'capture-status': status };
    const doc = { getElementById: (id: string) => elements[id] ?? null, addEventListener: () => {} } as unknown as Document;
    const unhandled: unknown[] = [];
    const record = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', record);
    initCaptureMenu({} as OrchardHandle, () => { throw new Error('clock broke'); }, doc);

    // #when
    item.dispatchEvent(new Event('click'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', record);

    // #then
    expect(attrs.has('aria-busy')).toBe(false);
    expect(status.textContent).toBe('Capture failed. Try a smaller size.');
    expect(unhandled).toEqual([]);
  });
});

vi.mock('../../../src/orchard/capture', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/orchard/capture')>()),
  downloadBlob: () => undefined,
  asciiFromScene: () => [],
  asciiDocument: () => '',
}));

function openMenu(focusInside: boolean) {
  const focused: string[] = [];
  const status = { textContent: '' };
  const item = Object.assign(new EventTarget(), { dataset: { capture: 'text' } });
  const menu = {
    hidden: false,
    setAttribute: () => {},
    removeAttribute: () => {},
    querySelectorAll: () => [item],
    contains: () => focusInside,
  };
  const button = Object.assign(new EventTarget(), { setAttribute: () => {}, focus: () => focused.push('button') });
  let keydown: (e: { key: string }) => void = () => {};
  const elements: Record<string, unknown> = { 'capture-button': button, 'capture-menu': menu, 'capture-status': status };
  const doc = {
    getElementById: (id: string) => elements[id] ?? null,
    addEventListener: (_: string, fn: (e: { key: string }) => void) => void (keydown = fn),
    activeElement: item,
  } as unknown as Document;
  const handle = { overview: { projects: [] }, scene: { traverse: () => {} }, camera: {}, renderer: {} } as unknown as OrchardHandle;
  initCaptureMenu(handle, () => new Date('2026-12-14T00:00:00Z'), doc);
  return { menu, item, focused, status, escape: () => keydown({ key: 'Escape' }) };
}

describe('initCaptureMenu closing', () => {
  it('closes on Escape and returns focus to the button when focus was inside', () => {
    // #given
    const h = openMenu(true);

    // #when
    h.escape();

    // #then
    expect(h.menu.hidden).toBe(true);
    expect(h.focused).toEqual(['button']);
  });

  it('closes on Escape without stealing focus from outside the menu', () => {
    // #given
    const h = openMenu(false);

    // #when
    h.escape();

    // #then
    expect(h.menu.hidden).toBe(true);
    expect(h.focused).toEqual([]);
  });

  it('closes and returns focus after a clean plain-text save', async () => {
    // #given
    const h = openMenu(true);

    // #when
    h.item.dispatchEvent(new Event('click'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    // #then
    expect(h.status.textContent).toBe('Saved plain text.');
    expect(h.menu.hidden).toBe(true);
    expect(h.focused).toEqual(['button']);
  });
});

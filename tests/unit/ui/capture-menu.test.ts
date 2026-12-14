import { describe, expect, it } from 'vitest';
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

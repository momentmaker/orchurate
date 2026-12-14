import { describe, expect, it } from 'vitest';
import { digitIndex, initKeys, isTyping } from '../../../src/ui/keys';

const key = (k: string, mods: Partial<{ altKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) => ({
  key: k, altKey: false, ctrlKey: false, metaKey: false, ...mods,
});

describe('digitIndex', () => {
  it('maps 1–9 to 0–8', () => {
    // #then
    expect(digitIndex(key('1'))).toBe(0);
    expect(digitIndex(key('9'))).toBe(8);
  });

  it('ignores 0, letters and modified keys', () => {
    // #then
    expect(digitIndex(key('0'))).toBeNull();
    expect(digitIndex(key('a'))).toBeNull();
    expect(digitIndex(key('1', { metaKey: true }))).toBeNull();
  });
});

describe('isTyping', () => {
  it('is true for inputs, textareas, selects and editable elements', () => {
    // #then
    expect(isTyping({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true);
    expect(isTyping({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget)).toBe(true);
  });

  it('is false for buttons, the page and no target', () => {
    // #then
    expect(isTyping({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isTyping(null)).toBe(false);
  });
});

describe('initKeys', () => {
  function setup(buttons: Array<{ visible: boolean }>) {
    let handler: (e: unknown) => void = () => undefined;
    const focused: number[] = [];
    const jumps: number[] = [];
    const els = buttons.map((b, i) => ({ getClientRects: () => (b.visible ? [{}] : []), focus: () => void focused.push(i) }));
    const doc = {
      addEventListener: (_: string, fn: (e: unknown) => void) => void (handler = fn),
      querySelector: () => null,
      querySelectorAll: () => els,
    };
    const win = { dispatchEvent: (e: Event) => void jumps.push((e as CustomEvent<{ index: number }>).detail.index) };
    initKeys(doc as unknown as Document, win as unknown as Window);
    const press = (k: string, target: unknown = null) =>
      handler({ key: k, altKey: false, ctrlKey: false, metaKey: false, target, preventDefault: () => undefined });
    return { press, focused, jumps };
  }

  it('focuses a visible project button and jumps to its tree', () => {
    // #given
    const h = setup([{ visible: true }, { visible: true }]);

    // #when
    h.press('2');

    // #then
    expect(h.focused).toEqual([1]);
    expect(h.jumps).toEqual([1]);
  });

  it('does not focus a hidden project button but still jumps', () => {
    // #given
    const h = setup([{ visible: false }, { visible: false }]);

    // #when
    h.press('1');

    // #then
    expect(h.focused).toEqual([]);
    expect(h.jumps).toEqual([0]);
  });

  it('ignores digits typed into an input', () => {
    // #given
    const h = setup([{ visible: true }]);

    // #when
    h.press('1', { tagName: 'INPUT' });

    // #then
    expect(h.jumps).toEqual([]);
  });
});

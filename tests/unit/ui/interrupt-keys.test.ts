import { describe, expect, it } from 'vitest';
import { keyInterrupts } from '../../../src/ui/interrupt-keys';

describe('keyInterrupts', () => {
  const key = (k: string, mods: Partial<{ altKey: boolean; ctrlKey: boolean; metaKey: boolean }> = {}) => ({
    key: k, altKey: false, ctrlKey: false, metaKey: false, ...mods,
  });

  it('lets modifier-only keys and Tab through', () => {
    // #then
    for (const k of ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab']) expect(keyInterrupts(key(k))).toBe(false);
  });

  it('lets shortcuts through', () => {
    // #then
    expect(keyInterrupts(key('r', { metaKey: true }))).toBe(false);
    expect(keyInterrupts(key('l', { ctrlKey: true }))).toBe(false);
    expect(keyInterrupts(key('ArrowLeft', { altKey: true }))).toBe(false);
  });

  it('stops on every other key', () => {
    // #then
    for (const k of ['ArrowRight', 'Escape', 'a', 'Enter', ' ']) expect(keyInterrupts(key(k))).toBe(true);
  });
});

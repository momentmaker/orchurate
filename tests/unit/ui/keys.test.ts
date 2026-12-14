import { describe, expect, it } from 'vitest';
import { digitIndex } from '../../../src/ui/keys';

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

import { describe, expect, it } from 'vitest';
import { grownBefore, INTRO_KEY, introWanted, markGrown } from '../../../src/orchard/intro';

const fresh = { reducedMotion: false, landing: true, grownBefore: false };

describe('introWanted', () => {
  it('grows in when landing fresh with motion allowed', () => {
    // #then
    expect(introWanted(fresh)).toBe(true);
  });

  it.each([
    ['under reduced motion', { ...fresh, reducedMotion: true }],
    ['on a link to a station', { ...fresh, landing: false }],
    ['a second time in the session', { ...fresh, grownBefore: true }],
  ])('stays still %s', (_name, o) => {
    // #then
    expect(introWanted(o)).toBe(false);
  });
});

describe('session storage', () => {
  it('remembers the grow-in for the session', () => {
    // #given
    const store = new Map<string, string>();
    const storage = { getItem: (k: string): string | null => store.get(k) ?? null, setItem: (k: string, v: string): void => void store.set(k, v) };

    // #when
    markGrown(storage);

    // #then
    expect([store.get(INTRO_KEY), grownBefore(storage)]).toEqual(['1', true]);
  });

  it('treats storage that throws or is missing as never grown, and never throws itself', () => {
    // #given
    const broken = {
      getItem: (): string | null => {
        throw new Error('denied');
      },
      setItem: (): void => {
        throw new Error('denied');
      },
    };

    // #when
    const marking = (): void => markGrown(broken);

    // #then
    expect([grownBefore(broken), grownBefore(null), marking]).toEqual([false, false, expect.any(Function)]);
    expect(marking).not.toThrow();
  });
});

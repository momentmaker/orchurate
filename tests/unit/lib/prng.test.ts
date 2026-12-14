import { describe, expect, it } from 'vitest';
import { hashString, seeded } from '../../../src/lib/prng';

describe('prng', () => {
  it('hashes the same string to the same number', () => {
    // #then
    expect(hashString('kept')).toBe(hashString('kept'));
    expect(hashString('kept')).not.toBe(hashString('ehlo'));
  });

  it('produces the same sequence for the same seed parts', () => {
    // #given
    const a = seeded('repo', 'src/a.ts');

    // #when
    const b = seeded('repo', 'src/a.ts');

    // #then
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('stays within [0, 1)', () => {
    // #given
    const r = seeded('range');

    // #then
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

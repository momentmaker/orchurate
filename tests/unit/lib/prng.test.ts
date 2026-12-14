import { describe, expect, it } from 'vitest';
import { hashString, seeded } from '../../../src/lib/prng';

describe('prng', () => {
  it('hashes the same string to the same number', () => {
    expect(hashString('kept')).toBe(hashString('kept'));
    expect(hashString('kept')).not.toBe(hashString('ehlo'));
  });

  it('produces the same sequence for the same seed parts', () => {
    const a = seeded('repo', 'src/a.ts');
    const b = seeded('repo', 'src/a.ts');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('stays within [0, 1)', () => {
    const r = seeded('range');
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

import { seeded } from '../lib/prng';

export function sampleIndices(total: number, count: number, ...key: string[]): number[] {
  const n = Math.max(0, Math.min(total, Math.floor(count)));
  const rng = seeded(...key, 'sample');
  const pool = Array.from({ length: total }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (total - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n).sort((a, b) => a - b);
}

import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, TreeNode } from '../../../src/lib/types';
import { noteFrequency, PENTATONIC_C4 } from '../../../src/sound/score';
import { CLEARING_LEVEL, euclid, MAX_VOICES, STEP_CHOICES, voiceFor, voiceMix } from '../../../src/sound/voice';

const NOW = new Date('2026-12-14T12:00:00Z');
const nowSec = NOW.getTime() / 1000;
const DAY = 86_400;
const commit = (daysAgo: number, m = 'work'): CommitRecord => ({ t: nowSec - daysAgo * DAY, m, a: 1, d: 0, f: [] });
const tree = (lines: number): TreeNode => ({ name: 'root', lines, children: [] });
const project = (id: string, over: Partial<OverviewProject> = {}): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  languages: ['TypeScript'],
  ...over,
});
const inScale = (freq: number): boolean => {
  let f = freq;
  while (f >= 523.25) f /= 2;
  while (f < 261.62) f *= 2;
  return PENTATONIC_C4.some((p) => Math.abs(p - f) < 0.05);
};

describe('euclid', () => {
  it('spreads pulses evenly', () => {
    // #then
    expect(euclid(3, 8)).toEqual([true, false, false, true, false, false, true, false]);
    expect(euclid(5, 8).filter(Boolean)).toHaveLength(5);
  });

  it('rotates the pattern to the right', () => {
    // #then
    expect(euclid(3, 8, 1)).toEqual([false, true, false, false, true, false, false, true]);
  });
});

describe('voiceFor', () => {
  it('gives the same tree the same voice every time', () => {
    // #then
    expect(voiceFor(project('kept'), NOW)).toEqual(voiceFor(project('kept'), NOW));
  });

  it('gives different trees different voices', () => {
    // #when
    const a = voiceFor(project('kept'), NOW);
    const b = voiceFor(project('pancakemaker'), NOW);

    // #then
    expect([a.root, a.degrees.join(), a.steps]).not.toEqual([b.root, b.degrees.join(), b.steps]);
  });

  it('only ever plays notes of the shared pentatonic scale', () => {
    for (const id of ['a', 'b', 'c', 'kept', 'ehlo', 'open-points']) {
      // #when
      const v = voiceFor(project(id), NOW);

      // #then
      for (const d of v.degrees) expect(inScale(noteFrequency(d + v.register * 5))).toBe(true);
    }
  });

  it('keeps the rhythm musical: a known step count and at least two pulses', () => {
    // #when
    const v = voiceFor(project('kept', { commits: Array.from({ length: 200 }, (_, i) => commit(i % 80)) }), NOW);

    // #then
    expect(STEP_CHOICES).toContain(v.steps);
    expect(v.pulses).toBeGreaterThanOrEqual(2);
    expect(v.pulses).toBeLessThan(v.steps);
  });

  it('plays busier when the tree was tended more in the last 90 days', () => {
    // #when
    const quiet = voiceFor(project('kept', { commits: [commit(200)] }), NOW);
    const busy = voiceFor(project('kept', { commits: Array.from({ length: 60 }, (_, i) => commit(i)) }), NOW);

    // #then
    expect(busy.pulses).toBeGreaterThan(quiet.pulses);
  });

  it('sings lower for bigger trees and brighter when recently tended', () => {
    // #when
    const small = voiceFor(project('kept', { tree: tree(1_000), commits: [commit(1)] }), NOW);
    const big = voiceFor(project('kept', { tree: tree(80_000), commits: [commit(1)] }), NOW);
    const stale = voiceFor(project('kept', { tree: tree(1_000), commits: [commit(300)] }), NOW);

    // #then
    expect(big.register).toBeLessThan(small.register);
    expect(small.timbre.cutoff).toBeGreaterThan(stale.timbre.cutoff);
  });

  it('shifts the tune with a new commit but keeps the tree recognizable', () => {
    // #when
    const before = voiceFor(project('kept', { commits: [commit(3, 'feat: a')] }), NOW);
    const after = voiceFor(project('kept', { commits: [commit(1, 'fix: b'), commit(3, 'feat: a')] }), NOW);

    // #then
    expect(after.root).toBe(before.root);
    expect(after.timbre.wave).toBe(before.timbre.wave);
    expect([after.rotation, after.degrees.join()]).not.toEqual([before.rotation, before.degrees.join()]);
  });
});

describe('voiceMix', () => {
  const stationOf = [1, 2, 3, 4];

  it('sounds at most the two nearest trees, loudest at its own station', () => {
    // #when
    const mix = voiceMix(2, stationOf, 6, [0, 0.5, -0.5, 0.9]);

    // #then
    expect(mix).toHaveLength(MAX_VOICES);
    expect(mix[0]).toEqual({ index: 1, level: 1, pan: 0.4 });
  });

  it('keeps the opening quiet', () => {
    // #then
    expect(voiceMix(0, stationOf, 6, [0, 0, 0, 0])).toEqual([]);
  });

  it('plays every voice quietly together in the clearing', () => {
    // #when
    const mix = voiceMix(5, stationOf, 6, [0, 0, 0, 0]);

    // #then
    expect(mix.map((m) => m.level)).toEqual([CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL]);
  });
});

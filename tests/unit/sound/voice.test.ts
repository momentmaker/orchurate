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
const baseRatio = (depth: number): number => (depth === 0.6 ? 2 : depth === 1.4 ? 3.5 : 1);
const jitterOf = (v: { timbre: { fmRatio: number; fmDepth: number } }): number => v.timbre.fmRatio / baseRatio(v.timbre.fmDepth);
const inScale = (freq: number): boolean => {
  let f = freq;
  while (f >= 523.25) f /= 2;
  while (f < 261.62) f *= 2;
  return PENTATONIC_C4.some((p) => Math.abs(p - f) < 0.05);
};

describe('euclid', () => {
  it('spreads pulses evenly', () => {
    // #given
    const pulses = 3;

    // #when
    const pattern = euclid(pulses, 8);

    // #then
    expect(pattern).toEqual([true, false, false, true, false, false, true, false]);
    expect(euclid(5, 8).filter(Boolean)).toHaveLength(5);
  });

  it('rotates the pattern to the right', () => {
    // #given
    const rotation = 1;

    // #when
    const pattern = euclid(3, 8, rotation);

    // #then
    expect(pattern).toEqual([false, true, false, false, true, false, false, true]);
  });
});

describe('voiceFor', () => {
  it('gives the same tree the same voice every time', () => {
    // #given
    const first = voiceFor(project('kept'), NOW);

    // #when
    const second = voiceFor(project('kept'), NOW);

    // #then
    expect(second).toEqual(first);
  });

  it('gives different trees different voices', () => {
    // #given
    const ids = ['kept', 'pancakemaker'];

    // #when
    const a = voiceFor(project(ids[0]), NOW);
    const b = voiceFor(project(ids[1]), NOW);

    // #then
    expect([a.root, a.degrees.join(), a.steps]).not.toEqual([b.root, b.degrees.join(), b.steps]);
  });

  it('only ever plays notes of the shared pentatonic scale', () => {
    // #given
    const ids = ['a', 'b', 'c', 'kept', 'ehlo', 'open-points'];

    for (const id of ids) {
      // #when
      const v = voiceFor(project(id), NOW);

      // #then
      for (const d of v.degrees) expect(inScale(noteFrequency(d + v.register * 5))).toBe(true);
    }
  });

  it('keeps the rhythm musical: a known step count and at least two pulses', () => {
    // #given
    const commits = Array.from({ length: 200 }, (_, i) => commit(i % 80));

    // #when
    const v = voiceFor(project('kept', { commits }), NOW);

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

describe('voiceFor timbre stability', () => {
  it('keeps the fm jitter when a repo gains or loses a detected language', () => {
    // #given
    const ids = ['kept', 'pancakemaker', 'ehlo', 'open-points'];

    for (const id of ids) {
      // #when
      const withLanguage = voiceFor(project(id, { languages: ['TypeScript'] }), NOW);
      const without = voiceFor(project(id, { languages: [] }), NOW);

      // #then
      expect(jitterOf(without)).toBeCloseTo(jitterOf(withLanguage), 10);
    }
  });
});

describe('voiceMix', () => {
  const stationOf = [1, 2, 3, 4];

  it('sounds at most the two nearest trees, loudest at its own station', () => {
    // #when
    const mix = voiceMix(2, stationOf, 6, [0, 0.5, -0.5, 0.9]);

    // #then
    expect(mix.length).toBeLessThanOrEqual(MAX_VOICES);
    expect(mix[0]).toEqual({ index: 1, level: 1, pan: 0.4 });
  });

  it('keeps the opening quiet', () => {
    // #given
    const screenX = [0, 0, 0, 0];

    // #when
    const mix = voiceMix(0, stationOf, 6, screenX);

    // #then
    expect(mix).toEqual([]);
  });

  it('plays every voice quietly together in the clearing', () => {
    // #when
    const mix = voiceMix(5, stationOf, 6, [0, 0, 0, 0]);

    // #then
    expect(mix.map((m) => m.level)).toEqual([CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL, CLEARING_LEVEL]);
  });
});

describe('voiceMix continuity', () => {
  it('never jumps by more than 0.05 for a 0.01 step along the whole walk', () => {
    // #given
    const stationOf = [1, 2, 3, 4];
    const levelsAt = (t: number): number[] => {
      const mix = voiceMix(t, stationOf, 6, [0, 0, 0, 0]);
      return stationOf.map((_, i) => mix.find((m) => m.index === i)?.level ?? 0);
    };
    let worst = 0;

    // #when
    for (let t = 0; t < 5.5; t += 0.01) {
      const a = levelsAt(t);
      const b = levelsAt(t + 0.01);
      worst = Math.max(worst, ...a.map((v, i) => Math.abs(v - b[i])));
    }

    // #then
    expect(worst).toBeLessThanOrEqual(0.05);
  });
});

describe('voiceMix edge cases', () => {
  const levelOf = (mix: ReturnType<typeof voiceMix>, index: number): number => mix.find((m) => m.index === index)?.level ?? 0;

  it('ignores a project missing from the walk (station -1) near the opening', () => {
    // #given
    const stationOf = [-1, 1, 2];

    // #when
    const mix = voiceMix(0.3, stationOf, 5, [0, 0, 0]);

    // #then
    expect(levelOf(mix, 0)).toBe(0);
  });

  it('does not let a missing project shift the neighbor cutoff', () => {
    // #given
    const withMissing = voiceMix(2.5, [-1, 1, 2, 3], 6, [0, 0, 0, 0]);
    const without = voiceMix(2.5, [1, 2, 3], 6, [0, 0, 0]);

    // #then
    expect(levelOf(withMissing, 2)).toBeCloseTo(levelOf(without, 1), 10);
    expect(levelOf(withMissing, 3)).toBeCloseTo(levelOf(without, 2), 10);
  });

  it('sounds only the tree at its own station and lets a neighbor in about 0.25 stations away', () => {
    // #given
    const stationOf = [1, 2, 3, 4];

    // #when
    const atStation = voiceMix(2, stationOf, 6, [0, 0, 0, 0]);
    const nearby = voiceMix(2.25, stationOf, 6, [0, 0, 0, 0]);

    // #then
    expect(atStation.map((m) => m.index)).toEqual([1]);
    expect(levelOf(nearby, 2)).toBeGreaterThan(0);
  });
});

describe('voiceMix at the ends of the walk', () => {
  const walkOf = (trees: number): { stationOf: number[]; stationCount: number } => ({
    stationOf: Array.from({ length: trees }, (_, i) => i + 1),
    stationCount: trees + 2,
  });
  const levelsAt = (t: number, trees: number): number[] => {
    const { stationOf, stationCount } = walkOf(trees);
    const mix = voiceMix(t, stationOf, stationCount, stationOf.map(() => 0));
    return stationOf.map((_, i) => mix.find((m) => m.index === i)?.level ?? 0);
  };

  for (const trees of [7, 8]) {
    it(`sounds only the first tree at the first tree of a ${trees}-tree walk`, () => {
      // #when
      const levels = levelsAt(1, trees);

      // #then
      expect(levels).toEqual([1, ...Array<number>(trees - 1).fill(0)]);
    });

    it(`sounds only the last tree at the last tree of a ${trees}-tree walk`, () => {
      // #when
      const levels = levelsAt(trees, trees);

      // #then
      expect(levels).toEqual([...Array<number>(trees - 1).fill(0), 1]);
    });

    it(`sounds only each tree at its own station along a ${trees}-tree walk`, () => {
      // #given
      const stations = Array.from({ length: trees }, (_, i) => i + 1);

      // #when
      const soloists = stations.map((s) => levelsAt(s, trees).filter((level) => level > 0).length);

      // #then
      expect(soloists).toEqual(stations.map(() => 1));
    });

    it(`plays every voice at the clearing level in the clearing of a ${trees}-tree walk`, () => {
      // #when
      const levels = levelsAt(trees + 1, trees);

      // #then
      expect(levels).toEqual(Array<number>(trees).fill(CLEARING_LEVEL));
    });

    it(`sounds at most two voices before the clearing blend of a ${trees}-tree walk`, () => {
      // #given
      let loudest = 0;

      // #when
      for (let t = 0; t <= trees; t += 0.01) loudest = Math.max(loudest, levelsAt(t, trees).filter((level) => level > 0).length);

      // #then
      expect(loudest).toBeLessThanOrEqual(MAX_VOICES);
    });

    it(`starts the clearing chord only after the last tree of a ${trees}-tree walk`, () => {
      // #when
      const halfway = levelsAt(trees + 0.5, trees);

      // #then
      expect(halfway.slice(0, -1).every((level) => level > 0 && level < CLEARING_LEVEL)).toBe(true);
    });

    it(`never jumps by more than 0.05 for a 0.01 step across a ${trees}-tree walk`, () => {
      // #given
      let worst = 0;

      // #when
      for (let t = 0; t < trees + 1; t += 0.01) {
        const a = levelsAt(t, trees);
        const b = levelsAt(t + 0.01, trees);
        worst = Math.max(worst, ...a.map((v, i) => Math.abs(v - b[i])));
      }

      // #then
      expect(worst).toBeLessThanOrEqual(0.05);
    });
  }
});

import { describe, expect, it } from 'vitest';
import {
  boostEnvelope, firstDelaySeconds, flareFor, glyphVisible, leafCount, messageChars, nextDelaySeconds, pickCommit, pulsePhase, sapDelay, seedlingPulse,
  thicknessFor,
  RISE_SECONDS, SPREAD_SECONDS, TAIL_SECONDS,
} from '../../../src/orchard/sap';

const commit = (a: number, d: number) => ({ t: 0, m: 'm', a, d, f: [] });

describe('sap timing', () => {
  it('waits 4–8 seconds between pulses', () => {
    // #then
    expect(nextDelaySeconds(() => 0)).toBe(4);
    expect(nextDelaySeconds(() => 0.999)).toBeCloseTo(7.996);
  });

  it('halves both the first and the later waits for a freshly tended tree', () => {
    // #then
    expect(firstDelaySeconds(() => 1, false)).toBeCloseTo(5);
    expect(firstDelaySeconds(() => 1, true)).toBeCloseTo(3);
    expect(sapDelay(() => 0, true)).toBe(2);
    expect(sapDelay(() => 0, false)).toBe(4);
  });

  it('rises, then spreads, then finishes', () => {
    // #then
    expect(pulsePhase(0)).toEqual({ rise: 0, spread: 0, done: false });
    expect(pulsePhase(RISE_SECONDS)).toEqual({ rise: 1, spread: 0, done: false });
    expect(pulsePhase(RISE_SECONDS + SPREAD_SECONDS / 2).spread).toBeCloseTo(0.5);
    expect(pulsePhase(RISE_SECONDS + SPREAD_SECONDS + TAIL_SECONDS).done).toBe(true);
  });

  it('flares up and back down during the spread', () => {
    // #then
    expect(boostEnvelope(0)).toBe(0);
    expect(boostEnvelope(0.5)).toBeCloseTo(1);
    expect(boostEnvelope(1)).toBeCloseTo(0);
  });
});

describe('sap sizing', () => {
  it('flares in proportion to lines added, not deleted', () => {
    // #then
    expect(flareFor(commit(0, 500))).toBe(0);
    expect(flareFor(commit(5000, 0))).toBe(1);
    expect(flareFor(commit(50, 0))).toBeGreaterThan(flareFor(commit(5, 0)));
    expect(flareFor(commit(1, 0))).toBeGreaterThanOrEqual(0.15);
  });

  it('thickens the pulse with the commit total size', () => {
    // #then
    expect(thicknessFor(commit(0, 0))).toBe(0.3);
    expect(thicknessFor(commit(100_000, 100_000))).toBe(1);
    expect(thicknessFor(commit(0, 500))).toBeGreaterThan(thicknessFor(commit(0, 5)));
  });

  it('hides whitespace in risen messages', () => {
    // #then
    expect(messageChars('fix: a b').map(glyphVisible)).toEqual([true, true, true, true, false, true, false, true]);
  });

  it('pulses seedlings gently between 0 and 0.7', () => {
    // #when
    const samples = Array.from({ length: 50 }, (_, i) => seedlingPulse(i * 0.1));

    // #then
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...samples)).toBeLessThanOrEqual(0.7);
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.4);
  });

  it('drops leaves only for deletions, capped at 40', () => {
    // #then
    expect(leafCount(0)).toBe(0);
    expect(leafCount(1)).toBe(1);
    expect(leafCount(100)).toBe(11);
    expect(leafCount(100000)).toBe(40);
  });

  it('picks a commit or null', () => {
    // #given
    const list = [commit(1, 0), commit(2, 0)];

    // #then
    expect(pickCommit([], () => 0)).toBeNull();
    expect(pickCommit(list, () => 0.99)).toBe(list[1]);
  });

  it('cuts messages by code points', () => {
    // #then
    expect(messageChars('🌱🌱🌱', 2)).toEqual(['🌱', '🌱']);
  });
});

describe('sapDelay', () => {
  it('pulses a freshly tended tree twice as often', () => {
    // #given
    const rng = () => 0.5;

    // #when
    const normal = sapDelay(rng, false);
    const fresh = sapDelay(rng, true);

    // #then
    expect(fresh).toBeCloseTo(normal / 2);
  });
});

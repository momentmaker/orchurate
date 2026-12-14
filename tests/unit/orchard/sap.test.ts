import { describe, expect, it } from 'vitest';
import {
  boostEnvelope, intensityFor, leafCount, messageChars, nextDelaySeconds, pickCommit, pulsePhase,
  RISE_SECONDS, SPREAD_SECONDS, TAIL_SECONDS,
} from '../../../src/orchard/sap';

const commit = (a: number, d: number) => ({ t: 0, m: 'm', a, d, f: [] });

describe('sap timing', () => {
  it('waits 4–8 seconds between pulses', () => {
    expect(nextDelaySeconds(() => 0)).toBe(4);
    expect(nextDelaySeconds(() => 0.999)).toBeCloseTo(7.996);
  });

  it('rises, then spreads, then finishes', () => {
    expect(pulsePhase(0)).toEqual({ rise: 0, spread: 0, done: false });
    expect(pulsePhase(RISE_SECONDS)).toEqual({ rise: 1, spread: 0, done: false });
    expect(pulsePhase(RISE_SECONDS + SPREAD_SECONDS / 2).spread).toBeCloseTo(0.5);
    expect(pulsePhase(RISE_SECONDS + SPREAD_SECONDS + TAIL_SECONDS).done).toBe(true);
  });

  it('flares up and back down during the spread', () => {
    expect(boostEnvelope(0)).toBe(0);
    expect(boostEnvelope(0.5)).toBeCloseTo(1);
    expect(boostEnvelope(1)).toBeCloseTo(0);
  });
});

describe('sap sizing', () => {
  it('scales intensity with commit size, within [0.15, 1]', () => {
    expect(intensityFor(commit(0, 0))).toBe(0.15);
    expect(intensityFor(commit(5000, 5000))).toBe(1);
    expect(intensityFor(commit(50, 50))).toBeGreaterThan(intensityFor(commit(5, 5)));
  });

  it('drops leaves only for deletions, capped at 40', () => {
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
    expect(messageChars('🌱🌱🌱', 2)).toEqual(['🌱', '🌱']);
  });
});

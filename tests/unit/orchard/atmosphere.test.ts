import { describe, expect, it } from 'vitest';
import { atmosphereFor, moonIllumination, moonPhase, moonPhaseName, moonState, REFERENCE_NEW_MOON_MS, SYNODIC_DAYS } from '../../../src/orchard/atmosphere';

const at = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month - 1, day, hour, minute);
const DAY_MS = 86_400_000;

describe('moon phase', () => {
  it('is new at the reference and full half a cycle later', () => {
    // #then
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS))).toBeCloseTo(0, 5);
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS + (SYNODIC_DAYS / 2) * DAY_MS))).toBeCloseTo(0.5, 5);
    expect(moonPhase(new Date(REFERENCE_NEW_MOON_MS - DAY_MS))).toBeGreaterThan(0.9);
  });

  it('is dark when new and bright when full', () => {
    // #then
    expect(moonIllumination(0)).toBeCloseTo(0);
    expect(moonIllumination(0.5)).toBeCloseTo(1);
  });
});

describe('moon position', () => {
  it('rises in the east at 17:00, peaks at midnight and sets in the west at 07:00', () => {
    // #then
    expect(moonState(at(6, 1, 17))).toMatchObject({ visible: true, azimuthDeg: -60 });
    expect(moonState(at(6, 1, 17)).elevationDeg).toBeCloseTo(0);
    expect(moonState(at(6, 1, 0)).elevationDeg).toBeCloseTo(35);
    expect(moonState(at(6, 1, 7))).toMatchObject({ visible: true, azimuthDeg: 60 });
  });

  it('is hidden during the day', () => {
    // #then
    expect(moonState(at(6, 1, 12)).visible).toBe(false);
    expect(moonState(at(6, 1, 7, 1)).visible).toBe(false);
  });
});

describe('atmosphereFor', () => {
  it.each([
    [at(6, 1, 22), 1, 1, 0.6, 0x1b2a4a],
    [at(6, 1, 12), 0.05, 0.15, 1, 0x8fb3c9],
    [at(6, 1, 6), 0.3, 0.5, 0.8, 0xc98aa6],
    [at(6, 1, 18), 0.3, 0.5, 0.8, 0xd99a52],
  ])('%s → stars %s, aurora %s, forest %s, fog %s', (date, stars, aurora, forest, fog) => {
    // #when
    const a = atmosphereFor(date);

    // #then
    expect(a.starAlpha).toBeCloseTo(stars);
    expect(a.auroraAlpha).toBeCloseTo(aurora);
    expect(a.forestBrightness).toBeCloseTo(forest);
    expect(a.fogColor).toBe(fog);
  });

  it('makes winter stars brighter and colder, capped at 1', () => {
    // #then
    expect(atmosphereFor(at(1, 10, 6)).starAlpha).toBeCloseTo(0.36);
    expect(atmosphereFor(at(1, 10, 22)).starAlpha).toBe(1);
    expect(atmosphereFor(at(1, 10, 22)).starTint).toBe(0xcfe8ff);
    expect(atmosphereFor(at(6, 1, 22)).starTint).toBe(0xe8eeff);
  });

  it('thickens fog in autumn and winter', () => {
    // #then
    expect(atmosphereFor(at(6, 1, 22)).fogDensity).toBe(0.25);
    expect(atmosphereFor(at(10, 1, 22)).fogDensity).toBe(0.4);
    expect(atmosphereFor(at(1, 10, 22)).fogDensity).toBe(0.4);
  });

  it('colors the aurora by season', () => {
    // #then
    expect(atmosphereFor(at(4, 1, 22)).auroraColors).toEqual([0x7df9ff, 0xff8fcb]);
    expect(atmosphereFor(at(7, 1, 22)).auroraColors).toEqual([0xffd27a, 0xffe9b0]);
    expect(atmosphereFor(at(10, 1, 22)).auroraColors).toEqual([0xff5ab4, 0xb388ff]);
    expect(atmosphereFor(at(1, 10, 22)).auroraColors).toEqual([0xbfe6ff, 0xe8f6ff]);
  });
});

describe('moonPhaseName', () => {
  it('names the eight phases and wraps at a full cycle', () => {
    // #then
    expect([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 0.99].map(moonPhaseName)).toEqual([
      'new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent', 'new moon',
    ]);
  });

  it('falls back to the new moon for a phase that is not a number', () => {
    // #then
    expect(moonPhaseName(NaN)).toBe('new moon');
    expect(moonPhaseName(Infinity)).toBe('new moon');
  });
});

import { describe, expect, it } from 'vitest';
import { isMote, MOTE_SHARE, moteShare, WEATHER_STYLES, WEATHER_TEXT, weatherCount, weatherDensity, weatherFor, wrapScale } from '../../../src/orchard/weather';

describe('weatherFor', () => {
  it('snows in winter, drifts petals in spring and tumbles leaves in autumn', () => {
    // #then
    expect(weatherFor('winter', 'day')).toBe('snow');
    expect(weatherFor('spring', 'night')).toBe('petals');
    expect(weatherFor('autumn', 'dawn')).toBe('leaves');
  });

  it('lights fireflies on summer evenings and drifts pollen by day', () => {
    // #then
    expect(weatherFor('summer', 'dusk')).toBe('fireflies');
    expect(weatherFor('summer', 'night')).toBe('fireflies');
    expect(weatherFor('summer', 'day')).toBe('pollen');
  });
});

describe('weatherCount', () => {
  it('uses 600 particles on a laptop and 200 on a phone', () => {
    // #then
    expect(weatherCount('snow', false, false)).toBe(600);
    expect(weatherCount('snow', true, false)).toBe(200);
  });

  it('keeps pollen sparse', () => {
    // #then
    expect(weatherCount('pollen', false, false)).toBeLessThan(600);
  });

  it('shows no fireflies under reduced motion', () => {
    // #then
    expect(weatherCount('fireflies', false, true)).toBe(0);
    expect(weatherCount('snow', false, true)).toBe(600);
  });
});

describe('weatherDensity', () => {
  it('thins weather away before the trees are touched', () => {
    // #then
    expect(weatherDensity(1)).toBe(1);
    expect(weatherDensity(0.75)).toBeCloseTo(0.5);
    expect(weatherDensity(0.5)).toBe(0);
    expect(weatherDensity(0.25)).toBe(0);
  });
});

describe('wrapScale', () => {
  it('leaves a particle inside the cylinder where it is', () => {
    // #then
    expect(wrapScale(10, 26)).toBe(1);
    expect(wrapScale(26, 26)).toBe(1);
  });

  it('carries a particle just past the wall to the far side', () => {
    // #then
    expect(wrapScale(27, 26) * 27).toBeCloseTo(-25);
  });

  it('brings a particle that is far away back inside the cylinder', () => {
    // #then
    for (const d of [30, 60, 100, 1000]) expect(Math.abs(wrapScale(d, 26) * d)).toBeLessThanOrEqual(26);
  });
});

describe('weather glyphs', () => {
  it('lists every glyph the styles draw', () => {
    // #then
    for (const style of Object.values(WEATHER_STYLES)) for (const g of style.glyphs) expect(WEATHER_TEXT).toContain(g);
  });
});

describe('motes', () => {
  it('drift in at dawn and dusk in every season but summer nights keep their fireflies', () => {
    // #then
    expect(moteShare('snow', 'dawn', false)).toBe(MOTE_SHARE);
    expect(moteShare('leaves', 'dusk', false)).toBe(MOTE_SHARE);
    expect(moteShare('fireflies', 'dusk', false)).toBe(0);
  });

  it('stay away in daylight, at night and under reduced motion', () => {
    // #then
    expect([moteShare('snow', 'day', false), moteShare('snow', 'night', false), moteShare('snow', 'dawn', true)]).toEqual([0, 0, 0]);
  });

  it('make up about the given share of particles, spread through the list', () => {
    // #when
    const motes = Array.from({ length: 600 }, (_, i) => isMote(i, MOTE_SHARE)).filter(Boolean).length;
    const early = Array.from({ length: 100 }, (_, i) => isMote(i, MOTE_SHARE)).filter(Boolean).length;

    // #then
    expect(motes / 600).toBeCloseTo(MOTE_SHARE, 1);
    expect(early).toBeGreaterThan(5);
  });
});

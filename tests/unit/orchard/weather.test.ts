import { describe, expect, it } from 'vitest';
import { WEATHER_STYLES, WEATHER_TEXT, weatherCount, weatherDensity, weatherFor, wrapAround } from '../../../src/orchard/weather';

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

describe('wrapAround', () => {
  it('keeps a value within half a span of the center', () => {
    // #then
    expect(wrapAround(31, 0, 26)).toBeCloseTo(-21);
    expect(wrapAround(-27, 0, 26)).toBeCloseTo(25);
    expect(wrapAround(5, 100, 26)).toBeCloseTo(109);
  });
});

describe('weather glyphs', () => {
  it('lists every glyph the styles draw', () => {
    // #then
    for (const style of Object.values(WEATHER_STYLES)) for (const g of style.glyphs) expect(WEATHER_TEXT).toContain(g);
  });
});

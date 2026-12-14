import { describe, expect, it } from 'vitest';
import { mixColor, seasonFor, skyFor } from '../../../src/orchard/seasons';

const day = (m: number, d: number) => new Date(2026, m - 1, d, 12);
const at = (h: number, min = 0) => new Date(2026, 5, 1, h, min);

describe('seasonFor', () => {
  it.each([
    [day(3, 19), 'winter'], [day(3, 20), 'spring'], [day(6, 20), 'spring'], [day(6, 21), 'summer'],
    [day(9, 21), 'summer'], [day(9, 22), 'autumn'], [day(12, 20), 'autumn'], [day(12, 21), 'winter'],
    [day(1, 1), 'winter'],
  ])('%s is %s', (d, season) => {
    // #then
    expect(seasonFor(d)).toBe(season);
  });
});

describe('skyFor', () => {
  it.each([
    [at(4, 59), 'night'], [at(5), 'dawn'], [at(7, 59), 'dawn'], [at(8), 'day'], [at(16, 59), 'day'],
    [at(17), 'dusk'], [at(19, 59), 'dusk'], [at(20), 'night'], [at(0), 'night'],
  ])('%s is %s', (d, phase) => {
    // #then
    expect(skyFor(d)).toBe(phase);
  });
});

describe('mixColor', () => {
  it('interpolates channels', () => {
    // #then
    expect(mixColor(0x000000, 0xffffff, 0)).toBe(0x000000);
    expect(mixColor(0x000000, 0xffffff, 1)).toBe(0xffffff);
    expect(mixColor(0x000000, 0x0000ff, 0.5)).toBe(0x000080);
  });
});

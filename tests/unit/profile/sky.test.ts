import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { mixColor, PALETTE, SEASON_STYLE, SKY } from '../../../src/orchard/seasons';
import { hex } from '../../../src/profile/svg';
import { moonPath, moonSvg, skyDefs, treeTint, weatherSvg, WEATHER_PARTICLES } from '../../../src/profile/sky';
import { BIRTHDAY_GOLD } from '../../../src/orchard/tree-traits';
import { xmlProblems } from '../../helpers/xml';

const flags = (d: string): [string, string] => {
  const m = /A[\d.]+ [\d.]+ 0 0 (\d) .*A[\d.]+ [\d.]+ 0 0 (\d)/.exec(d);
  return [m![1], m![2]];
};

describe('sky', () => {
  it('uses the orchard sky colors for each mode', () => {
    // #then
    expect(skyDefs('day')).toContain(hex(SKY.day.top));
    expect(skyDefs('night')).toContain(hex(SKY.night.bottom));
    expect(skyDefs('day')).not.toEqual(skyDefs('night'));
  });

  it('tints a tree’s own color by season', () => {
    // #then
    expect(treeTint(0x937aff, 'autumn')).toBe(mixColor(0x937aff, SEASON_STYLE.autumn.tint, SEASON_STYLE.autumn.mix));
  });

  it('gilds a tree on its birthday', () => {
    // #given
    const tinted = mixColor(0x937aff, SEASON_STYLE.autumn.tint, SEASON_STYLE.autumn.mix);

    // #then
    expect(treeTint(0x937aff, 'autumn', true)).toBe(mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD));
  });
});

describe('moonPath', () => {
  it('draws nothing at a new moon', () => {
    // #then
    expect(moonPath(0, 50, 50, 20)).toBe('');
  });

  it('lights the right side while waxing and the left while waning', () => {
    // #then
    expect(flags(moonPath(0.1, 50, 50, 20))).toEqual(['1', '0']);
    expect(flags(moonPath(0.4, 50, 50, 20))).toEqual(['1', '1']);
    expect(flags(moonPath(0.6, 50, 50, 20))).toEqual(['0', '0']);
    expect(flags(moonPath(0.9, 50, 50, 20))).toEqual(['0', '1']);
  });

  it('wraps the moon in a group the banner can find', () => {
    // #then
    expect(moonSvg(new Date('2026-07-15T06:00:00Z'), 50, 50, 20)).toMatch(/^<g class="moon">/);
  });
});

describe('weatherSvg', () => {
  it('draws the set number of particles with the kind of motion it needs', () => {
    // #given
    const count = (s: string, cls: string): number => s.split(`class="${cls}"`).length - 1;

    // #then
    expect(count(weatherSvg('snow', seeded('a'), 1280, 350), 'wf')).toBe(WEATHER_PARTICLES);
    expect(count(weatherSvg('pollen', seeded('a'), 1280, 350), 'wd')).toBe(WEATHER_PARTICLES);
    expect(count(weatherSvg('fireflies', seeded('a'), 1280, 350), 'wb')).toBe(WEATHER_PARTICLES);
  });

  it('is deterministic for a seed and well-formed', () => {
    // #when
    const a = weatherSvg('leaves', seeded('d'), 1280, 350);

    // #then
    expect(a).toEqual(weatherSvg('leaves', seeded('d'), 1280, 350));
    expect(xmlProblems(`<svg>${a}</svg>`)).toEqual([]);
  });
});

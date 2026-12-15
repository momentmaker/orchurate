import { describe, expect, it } from 'vitest';
import { seeded } from '../../../src/lib/prng';
import { blossomsSvg, BLOSSOMS, growWrap, HALO_DAY, HALO_NIGHT, haloSvg, shootingStarSvg, sparksSvg } from '../../../src/profile/delights';
import { treeArt, type Placement } from '../../../src/profile/tree-art';
import { xmlProblems } from '../../helpers/xml';
import { fixtureProject } from '../../helpers/profile-fixture';

const art = treeArt(fixtureProject('kept'), 300, null, 'k');
const at: Placement = { x: 200, baseY: 220, scale: 10, color: '#937aff', fontSize: 5, delay: 0 };

describe('profile delights', () => {
  it('draws a well-formed halo in the tree color', () => {
    // #when
    const night = haloSvg('3', art, at, 'night');

    // #then
    expect(night).toContain('id="halo-3"');
    expect(night).toContain(`stop-color="#937aff" stop-opacity="${HALO_NIGHT}"`);
    expect(xmlProblems(`<svg xmlns="http://www.w3.org/2000/svg">${night}</svg>`)).toEqual([]);
  });

  it('makes the halo fainter by day', () => {
    // #then
    expect(haloSvg('3', art, at, 'day')).toContain(`stop-opacity="${HALO_DAY}"`);
  });

  it('wraps a tree so it grows from its base after a delay by walk index', () => {
    // #then
    expect(growWrap('<g/>', at, 0)).toBe('<g class="grow" style="transform-origin:200px 220px;animation-delay:0.25s"><g/></g>');
    expect(growWrap('<g/>', at, 2)).toContain('animation-delay:0.95s');
  });

  it('draws the asked number of sparks, and none for zero', () => {
    // #then
    expect(sparksSvg(art, at, 4, 0x937aff, seeded('s')).match(/class="spark"/g)).toHaveLength(4);
    expect(sparksSvg(art, at, 0, 0x937aff, seeded('s'))).toBe('');
  });

  it('hides the shooting star at rest so reduced motion never shows it', () => {
    // #then
    expect(shootingStarSvg(1280)).toMatch(/^<defs>.*<\/defs><g class="star" opacity="0">/);
  });

  it('blooms gold blossoms on a birthday tree', () => {
    // #then
    expect(blossomsSvg(art, at, seeded('b')).match(/✿/g)).toHaveLength(BLOSSOMS);
  });
});

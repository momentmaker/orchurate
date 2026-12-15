import { describe, expect, it } from 'vitest';
import { buildTree } from '../../../src/orchard/tree-builder';
import { treeArt, treeSvg, type Placement } from '../../../src/profile/tree-art';
import { xmlProblems } from '../../helpers/xml';
import { fixtureProject } from '../../helpers/profile-fixture';

const at: Placement = { x: 200, baseY: 220, scale: 17, color: '#7df9ff', fontSize: 6, delay: 0.5 };
const wrap = (body: string): string => `<svg>${body}</svg>`;

describe('treeArt', () => {
  it('samples up to the requested number of visible glyphs from a grown tree', () => {
    // #when
    const art = treeArt(fixtureProject('kept'), 700, null, '2026-07-15');

    // #then
    expect(art.seedling).toBe(false);
    expect(art.glyphs.length).toBeGreaterThan(500);
    expect(art.glyphs.length).toBeLessThanOrEqual(700);
    expect(art.glyphs.every((g) => !/\s/.test(g.char))).toBe(true);
  });

  it('draws a seedling for a seedling project', () => {
    // #when
    const art = treeArt(fixtureProject('sprout', { status: 'seedling' }), 700, null, 'k');

    // #then
    expect(art.seedling).toBe(true);
    expect(art.glyphs).toHaveLength(60);
    expect(art.anomaly).toBeNull();
  });

  it('places the anomaly at its real glyph position', () => {
    // #given
    const p = fixtureProject('kept');
    const built = buildTree(p.tree!, p.glyphs.file, 'kept');

    // #when
    const art = treeArt(p, 700, 1994, 'k');

    // #then
    expect(art.anomaly).toEqual({
      char: p.glyphs.chars[1994],
      x: built.glyphPositions[1994 * 3],
      y: built.glyphPositions[1994 * 3 + 1],
      z: built.glyphPositions[1994 * 3 + 2],
    });
  });

  it('ignores an out-of-range anomaly index', () => {
    // #then
    expect(treeArt(fixtureProject('kept'), 700, 99_999, 'k').anomaly).toBeNull();
    expect(treeArt(fixtureProject('kept'), 700, -1, 'k').anomaly).toBeNull();
  });
});

describe('treeSvg', () => {
  it('groups glyphs into three swaying bands anchored at the tree base', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('kept'), 700, null, 'k'), at);

    // #then
    for (const b of [0, 1, 2]) expect(svg).toContain(`class="b${b}" style="transform-origin:200px 220px;animation-delay:0.5s"`);
    expect(xmlProblems(wrap(svg))).toEqual([]);
  });

  it('draws the branches, so the canopy rests on a trunk that starts at the base', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('kept'), 700, null, 'k'), at);

    // #then
    expect(svg).toContain('<path class="branch" d="M200 220L');
    expect(svg.split('class="branch"').length - 1).toBeGreaterThanOrEqual(2);
    expect(xmlProblems(wrap(svg))).toEqual([]);
  });

  it('gives a seedling its stem', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('sprout', { status: 'seedling' }), 700, null, 'k'), at);

    // #then
    expect(svg).toContain('<path class="branch" d="M200 220L');
  });

  it('escapes glyph characters', () => {
    // #when
    const svg = treeSvg(treeArt(fixtureProject('kept'), 2000, null, 'k'), at);

    // #then
    expect(svg).toContain('&lt;');
    expect(svg).toContain('&amp;');
    expect(xmlProblems(wrap(svg))).toEqual([]);
  });

  it('draws the anomaly in gold only when a character is given', () => {
    // #given
    const art = treeArt(fixtureProject('kept'), 700, 10, 'k');

    // #then
    expect(treeSvg(art, at, '&')).toContain('class="anomaly" fill="#f2c14e"');
    expect(treeSvg(art, at, '&')).toContain('>&amp;</text>');
    expect(treeSvg(art, at)).not.toContain('anomaly');
  });
});

import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import { createSeasonView } from '../../../src/orchard/season-view';
import { mixColor, PALETTE, SEASON_STYLE } from '../../../src/orchard/seasons';
import { BIRTHDAY_GOLD } from '../../../src/orchard/tree-traits';
import { createTreeView, setBirths } from '../../../src/orchard/tree-view';
import { fakeViewContext } from './fake-view-context';

const BIRTH_BASE = 100;

function stubCanvasDocument(): void {
  const context = { createLinearGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined, fillStyle: '' };
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => context }) });
}

function setup() {
  const ctx = fakeViewContext();
  const project = seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone: 'grove', links: [] });
  const view = createTreeView(project, project.glyphs, [], ctx);
  setBirths(
    view,
    Float32Array.from({ length: view.glyphCount }, (_, i) => BIRTH_BASE + i),
    new Float32Array(view.built.segments.length / 3),
  );
  const seasons = createSeasonView(new THREE.Scene(), ctx);
  const layerOf = (): THREE.Points => view.group.children.find((c) => c !== view.points && c !== view.branches && c instanceof THREE.Points) as THREE.Points;
  return { ctx, view, seasons, layerOf };
}

describe('a season layer added during the replay', () => {
  beforeEach(stubCanvasDocument);
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['blossoms in spring', new Date(2026, 3, 15, 12)],
    ['frost in winter', new Date(2026, 0, 15, 12)],
  ])('follows the grow uniform with %s', (_name, date) => {
    // #given
    const { ctx, view, seasons, layerOf } = setup();

    // #when
    seasons.apply(date, [view]);
    const layer = layerOf();

    // #then
    expect((layer.material as THREE.ShaderMaterial).uniforms.uGrow).toBe(ctx.uGrow);
  });

  it('is born with the glyph it sits on, so it appears when that glyph does', () => {
    // #given
    const { view, seasons, layerOf } = setup();

    // #when
    seasons.apply(new Date(2026, 3, 15, 12), [view]);
    const layer = layerOf();

    // #then
    const births = layer.geometry.attributes.aBirth.array as Float32Array;
    const positions = layer.geometry.attributes.position.array as Float32Array;
    expect(births.length).toBeGreaterThan(0);
    births.forEach((birth, k) => {
      const glyph = birth - BIRTH_BASE;
      expect(positions[k * 3]).toBeCloseTo(view.built.glyphPositions[glyph * 3] + 0.05, 4);
    });
  });
});

describe('a birthday tree', () => {
  beforeEach(stubCanvasDocument);
  afterEach(() => vi.unstubAllGlobals());

  it('turns gold on top of the season tint', () => {
    // #given
    const ctx = fakeViewContext();
    const project = seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone: 'grove', links: [] });
    const view = createTreeView(project, project.glyphs, [], ctx, { color: 0x7affed });
    const seasons = createSeasonView(new THREE.Scene(), ctx, { birthdays: new Set(['apple']) });
    const date = new Date(2026, 7, 1, 12);

    // #when
    seasons.apply(date, [view]);

    // #then
    const style = SEASON_STYLE.summer;
    const expected = new THREE.Color(mixColor(mixColor(0x7affed, style.tint, style.mix), PALETTE.gold, BIRTHDAY_GOLD)).getHex();
    expect([
      (view.points.material.uniforms.uFarColor.value as THREE.Color).getHex(),
      (view.branches.material.uniforms.uColor.value as THREE.Color).getHex(),
    ]).toEqual([expected, expected]);
  });
});

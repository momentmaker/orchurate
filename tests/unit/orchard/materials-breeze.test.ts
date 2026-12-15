import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { calmBreeze, createBranchMaterial, createBreezeUniforms, createDiscMaterial, createGlyphMaterial } from '../../../src/orchard/materials';

const breeze = createBreezeUniforms();

describe('breeze in materials', () => {
  it('sways tree glyphs, discs and branches when asked to, sharing one set of uniforms', () => {
    // #when
    const glyph = createGlyphMaterial({ texture: new THREE.Texture(), cols: 1, rows: 1, far: 0, near: 0, uScale: { value: 1 }, uSky: { value: 1 }, breeze });
    const disc = createDiscMaterial({ color: 0, size: 1, uScale: { value: 1 }, uSky: { value: 1 }, breeze });
    const branch = createBranchMaterial({ color: 0, uGrow: { value: 0 }, breeze });

    // #then
    [glyph, disc, branch].forEach((m) => {
      expect(m.defines.BREEZE).toBe('');
      expect(m.uniforms.uBreeze).toBe(breeze.uBreeze);
    });
  });

  it('sways idly along one fixed direction, so a new gust does not jolt the canopy', () => {
    // #when
    const shader = createDiscMaterial({ color: 0, size: 1, uScale: { value: 1 }, uSky: { value: 1 }, breeze }).vertexShader;

    // #then
    expect(shader).toMatch(/IDLE_DIRECTION \* idle/);
  });

  it('leaves materials still when no breeze is passed', () => {
    // #when
    const disc = createDiscMaterial({ color: 0, size: 1, uScale: { value: 1 }, uSky: { value: 1 } });

    // #then
    expect(disc.defines.BREEZE).toBeUndefined();
  });

  it('calms the breeze for a capture and restores it afterwards', () => {
    // #given
    breeze.uBreeze.value.set(1, 0, 3, 0.8);
    breeze.uBreezeIdle.value = 0.05;

    // #when
    const restore = calmBreeze(breeze);
    const calm = [breeze.uBreeze.value.w, breeze.uBreezeIdle.value];
    restore();

    // #then
    expect(calm).toEqual([0, 0]);
    expect([breeze.uBreeze.value.w, breeze.uBreezeIdle.value]).toEqual([0.8, 0.05]);
  });
});

describe('disc cutoff', () => {
  const base = { color: 0xffffff, size: 1, uScale: { value: 1 }, uSky: { value: 1 } };

  it('keeps the usual cutoff for ordinary discs', () => {
    // #then
    expect(createDiscMaterial(base).uniforms.uCutoff.value).toBe(0.02);
  });

  it('lets a soft glow fade further before it is cut, so no ring shows', () => {
    // #then
    expect(createDiscMaterial({ ...base, cutoff: 0.003 }).uniforms.uCutoff.value).toBe(0.003);
  });
});

import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { createGlyphMaterial } from './materials';
import type { ViewContext } from './tree-view';
import { isMote, MOTE_COLOR, WEATHER_HEIGHT, WEATHER_RADIUS, WEATHER_STYLES, weatherCount, wrapScale, type WeatherKind } from './weather';

export interface WeatherView {
  apply(kind: WeatherKind, motes?: number): void;
  update(dt: number, nowSec: number, cameraX: number, cameraZ: number): void;
  setDensity(fraction: number): void;
}

const MAX = 600;
const FIREFLY_TOP = 3;

export function createWeatherView(scene: THREE.Scene, ctx: ViewContext, isPhone: boolean, reducedMotion: boolean): WeatherView {
  const rng = seeded('weather');
  const positions = new Float32Array(MAX * 3);
  const glyph = new Float32Array(MAX);
  const alpha = new Float32Array(MAX).fill(1);
  const tint = new Float32Array(MAX);
  const phase = Float32Array.from({ length: MAX }, () => rng() * Math.PI * 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(MAX), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: 0xffffff, near: 0xffffff, uScale: ctx.uScale, uSky: ctx.uSky, tint: MOTE_COLOR,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  let kind: WeatherKind = 'snow';
  let applied = false;
  let share = 0;
  let count = 0;
  let fraction = 1;
  let centerX = 0;
  let centerZ = 0;
  let centered = false;
  const drawn = (): number => Math.floor(count * fraction);
  const applyRange = (): void => geometry.setDrawRange(0, drawn());
  const scatter = (from: number, to: number): void => {
    const style = WEATHER_STYLES[kind];
    for (let i = from; i < to; i++) {
      const angle = rng() * Math.PI * 2;
      const reach = Math.sqrt(rng()) * WEATHER_RADIUS;
      positions[i * 3] = centerX + Math.cos(angle) * reach;
      positions[i * 3 + 1] = style.low ? 0.3 + rng() * FIREFLY_TOP : rng() * WEATHER_HEIGHT;
      positions[i * 3 + 2] = centerZ + Math.sin(angle) * reach;
    }
    geometry.attributes.position.needsUpdate = true;
  };
  scatter(0, MAX);

  return {
    apply(next: WeatherKind, motes = 0): void {
      if (applied && next === kind && motes === share) return;
      applied = true;
      kind = next;
      share = motes;
      const style = WEATHER_STYLES[kind];
      count = weatherCount(kind, isPhone, reducedMotion);
      material.uniforms.uFarColor.value.set(style.far);
      material.uniforms.uNearColor.value.set(style.near);
      material.uniforms.uSize.value = style.size;
      for (let i = 0; i < MAX; i++) {
        tint[i] = isMote(i, share) ? 1 : 0;
        glyph[i] = ctx.atlas.indexOf(tint[i] ? '·' : style.glyphs[i % style.glyphs.length]);
        alpha[i] = 1;
      }
      scatter(0, MAX);
      geometry.attributes.aGlyph.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
      geometry.attributes.aTint.needsUpdate = true;
      applyRange();
    },
    update(dt: number, nowSec: number, cameraX: number, cameraZ: number): void {
      const style = WEATHER_STYLES[kind];
      centerX = cameraX;
      centerZ = cameraZ;
      if (!centered) {
        centered = true;
        scatter(0, MAX);
      }
      const n = drawn();
      const top = style.low ? FIREFLY_TOP + 0.3 : WEATHER_HEIGHT;
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        const p = phase[i];
        const mote = tint[i] === 1;
        const sway = mote ? 0.25 : style.sway;
        const fall = mote ? 0 : style.fall;
        const dx = positions[j] + Math.sin(nowSec * 0.7 + p) * sway * dt - cameraX;
        const dz = positions[j + 2] + Math.cos(nowSec * 0.5 + p) * sway * dt - cameraZ;
        const k = wrapScale(Math.hypot(dx, dz), WEATHER_RADIUS);
        positions[j] = cameraX + dx * k;
        positions[j + 2] = cameraZ + dz * k;
        const y = positions[j + 1] - fall * (0.7 + 0.6 * ((p * 7) % 1)) * dt + (style.low ? Math.sin(nowSec + p) * 0.2 * dt : 0);
        positions[j + 1] = y < 0 ? top : y > top ? 0.3 : y;
        if (mote) alpha[i] = 0.45 + 0.35 * Math.sin(nowSec * 0.9 + p * 5);
        else if (style.blink) alpha[i] = 0.25 + 0.75 * Math.max(0, Math.sin(nowSec * 1.8 + p * 3));
      }
      geometry.attributes.position.needsUpdate = true;
      if (style.blink || share > 0) geometry.attributes.aAlpha.needsUpdate = true;
    },
    setDensity(next: number): void {
      const before = drawn();
      fraction = next;
      applyRange();
      if (drawn() > before) scatter(before, drawn());
    },
  };
}

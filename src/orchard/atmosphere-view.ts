import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { Atmosphere } from './atmosphere';
import { createDiscMaterial, createGlyphMaterial } from './materials';
import { mixColor, SEASON_STYLE } from './seasons';
import type { ViewContext } from './tree-view';

export interface AtmosphereView {
  apply(atm: Atmosphere): void;
  follow(cameraX: number, cameraZ: number): void;
  animate(nowSec: number): void;
  setDensity(density: number): void;
}

interface Layer {
  group: THREE.Group;
  factor: number;
}

export const FOREST_SPACING = 11;
export const FOREST_MARGIN = 70;
export const AURORA_SPAN_DEG = 200;
export const MIN_FOREST_TREES = 24;
export const MAX_FOREST_POINTS = 12_000;
export const FOREST_LAYER = 'forest';
export const MOON_LAYER = 'moon';
const LAPTOP_TREE_POINTS = 150;
const PHONE_TREE_POINTS = 60;
export const MAX_FOREST_TREES = Math.floor(MAX_FOREST_POINTS / LAPTOP_TREE_POINTS);
const STAR_GLYPHS = ['+', '*', '·', ':', "'"];
const AURORA_GLYPHS = ['0', '1', '|', ':', '.'];
const STAR_RADIUS = 180;
const MOON_DISTANCE = 170;
const MOON_RADIUS = 6;
const MOON_POINTS = 400;
const AURORA_RADIUS = 150;
const AURORA_COLUMNS = 140;
const FOREST_COLOR = 0x5fb7d6;
const FOG_INSET = 15;
const FOG_HEIGHT = 36;
const FAR = 1000;
const SKY_FOLLOW = 0.02;
const WORLD_FIXED = 1;

export function forestTreeCount(radius: number): number {
  return Math.min(MAX_FOREST_TREES, Math.max(MIN_FOREST_TREES, Math.round((2 * Math.PI * radius) / FOREST_SPACING)));
}

export function ringPoint(radius: number, angle: number): { x: number; z: number } {
  return { x: Math.sin(angle) * radius, z: -Math.cos(angle) * radius };
}

function makePoints(positions: number[], attributes: Record<string, number[]>, material: THREE.ShaderMaterial): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  for (const [name, values] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function farGlyphMaterial(ctx: ViewContext, color: number, size: number): THREE.ShaderMaterial {
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: color, near: color, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  material.uniforms.uGlyphDistance.value = FAR;
  material.uniforms.uSize.value = size;
  return material;
}

export function createAtmosphereView(scene: THREE.Scene, ctx: ViewContext, isPhone: boolean, forestRadius: number): AtmosphereView {
  const rng = seeded('atmosphere');
  const layers: Layer[] = [];
  const addLayer = (factor: number): THREE.Group => {
    const group = new THREE.Group();
    scene.add(group);
    layers.push({ group, factor });
    return group;
  };

  const starDots = createDiscMaterial({ color: 0xe8eeff, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  starDots.uniforms.uTwinkle.value = 1;
  const starGlyphs = farGlyphMaterial(ctx, 0xe8eeff, 2.6);
  const dots = { pos: [] as number[], size: [] as number[], phase: [] as number[] };
  const glyphs = { pos: [] as number[], glyph: [] as number[], alpha: [] as number[], boost: [] as number[] };
  for (let i = 0; i < (isPhone ? 700 : 1800); i++) {
    const theta = rng() * Math.PI * 2;
    const y = 0.08 + rng() * 0.92;
    const r = Math.sqrt(1 - y * y);
    const p = [Math.cos(theta) * r * STAR_RADIUS, y * STAR_RADIUS * 0.6 + 4, Math.sin(theta) * r * STAR_RADIUS];
    if (rng() < 0.06) {
      glyphs.pos.push(...p);
      glyphs.glyph.push(ctx.atlas.indexOf(STAR_GLYPHS[Math.floor(rng() * STAR_GLYPHS.length)]));
      glyphs.alpha.push(1);
      glyphs.boost.push(0);
    } else {
      dots.pos.push(...p);
      dots.size.push(0.5 + rng() * 1.2);
      dots.phase.push(rng() * Math.PI * 2);
    }
  }
  const starPoints = makePoints(dots.pos, { aSize: dots.size, aPhase: dots.phase }, starDots);
  addLayer(SKY_FOLLOW).add(starPoints, makePoints(glyphs.pos, { aGlyph: glyphs.glyph, aAlpha: glyphs.alpha, aBoost: glyphs.boost }, starGlyphs));

  const moonHolder = new THREE.Group();
  moonHolder.name = MOON_LAYER;
  addLayer(SKY_FOLLOW).add(moonHolder);
  const moonLit = createDiscMaterial({ color: 0xf2f7ff, size: 1.2, uScale: ctx.uScale, uSky: ctx.uSky });
  const moonDark = createDiscMaterial({ color: 0x7f9cc4, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  moonDark.uniforms.uAlpha.value = 0.25;
  let moonShown = -1;
  const buildMoon = (phase: number, illumination: number): void => {
    moonHolder.children.slice().forEach((child) => {
      moonHolder.remove(child);
      (child as THREE.Points).geometry.dispose();
    });
    const lit: number[] = [];
    const dark: number[] = [];
    const direction = phase < 0.5 ? 1 : -1;
    const r2 = seeded('moon');
    for (let i = 0; i < MOON_POINTS; i++) {
      const a = r2() * Math.PI * 2;
      const rr = MOON_RADIUS * Math.sqrt(r2());
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      const terminator = (1 - 2 * illumination) * Math.sqrt(Math.max(0, 1 - (y / MOON_RADIUS) ** 2));
      ((x / MOON_RADIUS) * direction > terminator ? lit : dark).push(x, y, 0);
    }
    moonHolder.add(
      makePoints(lit, { aSize: Array(lit.length / 3).fill(1) }, moonLit),
      makePoints(dark, { aSize: Array(dark.length / 3).fill(1) }, moonDark),
    );
    moonShown = phase;
  };

  const auroraDrift = new THREE.Group();
  addLayer(SKY_FOLLOW).add(auroraDrift);
  const auroraMaterials = [farGlyphMaterial(ctx, 0x7df9ff, 3.0), farGlyphMaterial(ctx, 0xff8fcb, 3.0)];
  const span = (AURORA_SPAN_DEG * Math.PI) / 180;
  auroraMaterials.forEach((material, band) => {
    const pos: number[] = [];
    const glyph: number[] = [];
    const alpha: number[] = [];
    for (let i = 0; i < AURORA_COLUMNS; i++) {
      const angle = -span / 2 + (i / (AURORA_COLUMNS - 1)) * span;
      const at = ringPoint(AURORA_RADIUS + band * 6, angle);
      const baseY = (band ? 55 : 40) + Math.sin(i * 0.22 + band) * 8;
      const length = 6 + Math.round(3 * Math.sin(i * 0.4 + band * 2));
      for (let j = 0; j < length; j++) {
        pos.push(at.x, baseY - j * 2.2, at.z);
        glyph.push(ctx.atlas.indexOf(AURORA_GLYPHS[Math.floor(rng() * AURORA_GLYPHS.length)]));
        alpha.push(1 - j / length);
      }
    }
    auroraDrift.add(makePoints(pos, { aGlyph: glyph, aAlpha: alpha, aBoost: Array(glyph.length).fill(0) }, material));
  });

  const forestMaterial = createDiscMaterial({ color: FOREST_COLOR, size: 0.9, uScale: ctx.uScale, uSky: ctx.uSky });
  const forestPositions: number[][] = [];
  const forestSizes: number[] = [];
  const perTree = isPhone ? PHONE_TREE_POINTS : LAPTOP_TREE_POINTS;
  const trees = forestTreeCount(forestRadius);
  for (let k = 0; k < trees; k++) {
    const at = ringPoint(forestRadius + rng() * 30, (k / trees) * Math.PI * 2 + (rng() - 0.5) * 0.04);
    const h = 6 + rng() * 8;
    let accepted = 0;
    while (accepted < perTree) {
      if (accepted < perTree * 0.12) {
        forestPositions.push([at.x, rng() * h * 0.45, at.z]);
      } else {
        const u = rng() * 2 - 1;
        const v = rng() * 2 - 1;
        const w = rng() * 2 - 1;
        if (u * u + v * v + w * w > 1) continue;
        forestPositions.push([at.x + u * h * 0.3, h * 0.65 + v * h * 0.35, at.z + w * h * 0.3]);
      }
      forestSizes.push(0.6 + rng() * 0.6);
      accepted++;
    }
  }
  for (let i = forestPositions.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [forestPositions[i], forestPositions[j]] = [forestPositions[j], forestPositions[i]];
    [forestSizes[i], forestSizes[j]] = [forestSizes[j], forestSizes[i]];
  }
  const forestPoints = makePoints(forestPositions.flat(), { aSize: forestSizes }, forestMaterial);
  forestPoints.name = FOREST_LAYER;
  addLayer(WORLD_FIXED).add(forestPoints);
  const thinnable = [starPoints, forestPoints].map((points) => ({ points, count: points.geometry.attributes.position.count }));

  const fogMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x1b2a4a) }, uDensity: { value: 0.25 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uDensity; varying vec2 vUv;
      void main() { float a = uDensity * pow(1.0 - abs(vUv.y * 2.0 - 1.0), 1.5); gl_FragColor = vec4(uColor, a);
      #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fogRadius = Math.max(20, forestRadius - FOG_INSET);
  const fog = new THREE.Mesh(new THREE.CylinderGeometry(fogRadius, fogRadius, FOG_HEIGHT, 72, 1, true), fogMaterial);
  fog.position.set(0, FOG_HEIGHT / 2 - 8, 0);
  addLayer(WORLD_FIXED).add(fog);

  return {
    apply(atm: Atmosphere): void {
      starDots.uniforms.uAlpha.value = atm.starAlpha;
      starDots.uniforms.uColor.value.set(atm.starTint);
      starGlyphs.uniforms.uAlpha.value = atm.starAlpha;
      starGlyphs.uniforms.uFarColor.value.set(atm.starTint);
      starGlyphs.uniforms.uNearColor.value.set(atm.starTint);
      auroraMaterials.forEach((material, i) => {
        material.uniforms.uFarColor.value.set(atm.auroraColors[i]);
        material.uniforms.uNearColor.value.set(atm.auroraColors[i]);
        material.uniforms.uAlpha.value = atm.auroraAlpha * 2.0;
      });
      const style = SEASON_STYLE[atm.season];
      forestMaterial.uniforms.uColor.value.set(mixColor(FOREST_COLOR, style.tint, style.mix));
      forestMaterial.uniforms.uAlpha.value = 0.7 * atm.forestBrightness;
      fogMaterial.uniforms.uColor.value.set(atm.fogColor);
      fogMaterial.uniforms.uDensity.value = atm.fogDensity * 1.5;
      moonHolder.visible = atm.moon.visible;
      if (atm.moon.visible) {
        const az = (atm.moon.azimuthDeg * Math.PI) / 180;
        const el = (atm.moon.elevationDeg * Math.PI) / 180;
        moonHolder.position.set(Math.sin(az) * MOON_DISTANCE, Math.sin(el) * MOON_DISTANCE * 0.6 + 8, -Math.cos(az) * MOON_DISTANCE);
        moonHolder.rotation.y = -az;
        if (Math.abs(atm.moon.phase - moonShown) > 0.005) buildMoon(atm.moon.phase, atm.moon.illumination);
      }
    },
    follow(cameraX: number, cameraZ: number): void {
      for (const layer of layers) layer.group.position.set(cameraX * (1 - layer.factor), 0, cameraZ * (1 - layer.factor));
    },
    animate(nowSec: number): void {
      starDots.uniforms.uTime.value = nowSec;
      auroraDrift.rotation.y = Math.sin(nowSec * 0.05) * 0.04;
    },
    setDensity(density: number): void {
      for (const { points, count } of thinnable) points.geometry.setDrawRange(0, Math.max(1, Math.floor(count * density)));
    },
  };
}

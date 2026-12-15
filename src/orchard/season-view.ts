import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { createDiscMaterial, createGlyphMaterial } from './materials';
import { mixColor, PALETTE, SEASON_STYLE, seasonFor, SKY, skyFor, type Season, type SkyPhase } from './seasons';
import { BIRTHDAY_GOLD } from './tree-traits';
import type { TreeView, ViewContext } from './tree-view';

export interface SeasonView {
  apply(date: Date, views: TreeView[]): void;
  applyTo(view: TreeView): void;
  update(nowSec: number, dt: number, views: TreeView[], visible: Set<number>, spawnLeaf: (v: TreeView, i: number) => void): void;
  forget(view: TreeView): void;
}

const BLOSSOM_SHARE = 0.05;
const FROST_SHARE = 0.03;
const DRIFT_INTERVAL = 0.8;
const RECHECK_SECONDS = 60;

function skyTexture(phase: SkyPhase): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable for the sky');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  grad.addColorStop(0, hex(SKY[phase].top));
  grad.addColorStop(1, hex(SKY[phase].bottom));
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSeasonView(scene: THREE.Scene, ctx: ViewContext, opts: { birthdays?: ReadonlySet<string> } = {}): SeasonView {
  const birthdays = opts.birthdays ?? new Set<string>();
  let season: Season = seasonFor(new Date());
  let phase: SkyPhase = skyFor(new Date());
  let sinceCheck = 0;
  let sinceDrift = 0;
  const layers = new Map<TreeView, THREE.Points>();

  const removeLayer = (view: TreeView): void => {
    const layer = layers.get(view);
    if (!layer) return;
    view.group.remove(layer);
    layer.geometry.dispose();
    (layer.material as THREE.Material).dispose();
    layers.delete(view);
  };

  const sampleIndices = (view: TreeView, share: number): number[] => {
    const rng = seeded(view.id, season);
    const n = Math.max(1, Math.floor(view.glyphCount * share));
    return Array.from({ length: n }, () => Math.floor(rng() * view.glyphCount));
  };

  const addLayer = (view: TreeView): void => {
    const style = SEASON_STYLE[season];
    if (style.particle !== 'blossom' && style.particle !== 'frost') return;
    const share = style.particle === 'blossom' ? BLOSSOM_SHARE : FROST_SHARE;
    const indices = sampleIndices(view, share);
    const positions = new Float32Array(indices.length * 3);
    indices.forEach((gi, k) => {
      positions.set(
        [view.built.glyphPositions[gi * 3] + 0.05, view.built.glyphPositions[gi * 3 + 1] + 0.05, view.built.glyphPositions[gi * 3 + 2]],
        k * 3,
      );
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const glyphBirths = view.points.geometry.attributes.aBirth.array;
    geometry.setAttribute('aBirth', new THREE.BufferAttribute(Float32Array.from(indices, (gi) => glyphBirths[gi]), 1));
    let layer: THREE.Points;
    if (style.particle === 'blossom') {
      const star = ctx.atlas.indexOf('*');
      geometry.setAttribute('aGlyph', new THREE.BufferAttribute(new Float32Array(indices.length).fill(star), 1));
      geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(indices.length), 1));
      geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(indices.length).fill(1), 1));
      layer = new THREE.Points(
        geometry,
        createGlyphMaterial({
          texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: style.particleColor, near: style.particleColor, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow, breeze: ctx.breeze,
        }),
      );
    } else {
      geometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(indices.length).fill(0.7), 1));
      layer = new THREE.Points(geometry, createDiscMaterial({ color: style.particleColor, size: 0.1, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow, breeze: ctx.breeze }));
    }
    view.group.add(layer);
    layers.set(view, layer);
  };

  const applyTo = (view: TreeView): void => {
    const style = SEASON_STYLE[season];
    const tinted = mixColor(view.baseFar, style.tint, style.mix);
    const far = birthdays.has(view.id) ? mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD) : tinted;
    view.points.material.uniforms.uFarColor.value.set(far);
    view.points.material.uniforms.uNearColor.value.set(mixColor(view.baseNear, style.tint, style.mix * 0.5));
    view.branches.material.uniforms.uColor.value.set(far);
    removeLayer(view);
    addLayer(view);
  };

  const applySky = (): void => {
    const old = scene.background;
    scene.background = skyTexture(phase);
    if (old instanceof THREE.Texture) old.dispose();
    ctx.uSky.value = SKY[phase].brightness;
  };

  const apply = (date: Date, views: TreeView[]): void => {
    season = seasonFor(date);
    phase = skyFor(date);
    applySky();
    views.forEach(applyTo);
  };

  return {
    apply,
    applyTo,
    update(nowSec: number, dt: number, views: TreeView[], visible: Set<number>, spawnLeaf: (v: TreeView, i: number) => void): void {
      sinceCheck += dt;
      if (sinceCheck >= RECHECK_SECONDS) {
        sinceCheck = 0;
        const now = new Date();
        if (seasonFor(now) !== season || skyFor(now) !== phase) apply(now, views);
      }
      if (SEASON_STYLE[season].particle !== 'drift') return;
      sinceDrift += dt;
      if (sinceDrift < DRIFT_INTERVAL) return;
      sinceDrift = 0;
      visible.forEach((i) => {
        const view = views[i];
        if (view.glyphCount > 0) spawnLeaf(view, Math.floor(((nowSec * 997) % 1) * view.glyphCount));
      });
    },
    forget: removeLayer,
  };
}

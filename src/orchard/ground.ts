import * as THREE from 'three';
import { createDiscMaterial, type SharedUniform } from './materials';
import { pathAlongs } from './path-glow';
import { PALETTE } from './seasons';
import type { SpiralLayout } from './spiral';
import type { ViewContext } from './tree-view';

const MARGIN = 28;
const VAULT_RADIUS = 10;
export const PATH_COLOR = 0x5fd4ff;

function points(positions: number[], sizes: number[], color: number, size: number, ctx: ViewContext): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  return new THREE.Points(geometry, createDiscMaterial({ color, size, uScale: ctx.uScale, uSky: ctx.uSky }));
}

export function createGround(layout: SpiralLayout, ctx: ViewContext, isPhone: boolean, uAlong: SharedUniform, colors: number[]): THREE.Group {
  const step = isPhone ? 2 : 1.4;
  const radius = layout.outerRadius + MARGIN;
  const disc: number[] = [];
  const discSizes: number[] = [];
  const vault: number[] = [];
  const vaultSizes: number[] = [];
  for (let x = -radius; x <= radius; x += step) {
    for (let z = -radius; z <= radius; z += step) {
      const r = Math.hypot(x, z);
      if (r > radius) continue;
      const nearVault = layout.vaultCenter !== null && Math.hypot(x - layout.vaultCenter.x, z - layout.vaultCenter.z) < VAULT_RADIUS;
      (nearVault ? vault : disc).push(x, 0, z);
      (nearVault ? vaultSizes : discSizes).push(0.6 + 0.4 * (1 - r / radius));
    }
  }
  const trail: number[] = [];
  for (const p of layout.path) trail.push(p.x, 0.02, p.z);

  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trail, 3));
  trailGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(Array(trail.length / 3).fill(1), 1));
  trailGeometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(pathAlongs(layout.path), 1));
  const rgb: number[] = [];
  const c = new THREE.Color();
  for (const color of colors) {
    c.set(color);
    rgb.push(c.r, c.g, c.b);
  }
  trailGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(rgb, 3));
  const trailPoints = new THREE.Points(trailGeometry, createDiscMaterial({ color: PATH_COLOR, size: 0.16, uScale: ctx.uScale, uSky: ctx.uSky, glow: uAlong, vertexColors: true }));

  const group = new THREE.Group();
  group.add(points(disc, discSizes, PALETTE.ground, 0.12, ctx));
  group.add(trailPoints);
  if (vault.length) group.add(points(vault, vaultSizes, PALETTE.vault, 0.12, ctx));
  return group;
}

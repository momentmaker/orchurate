import * as THREE from 'three';
import { createDiscMaterial } from './materials';
import { PALETTE } from './seasons';
import type { SpiralLayout } from './spiral';
import type { ViewContext } from './tree-view';

const MARGIN = 28;
const VAULT_RADIUS = 10;
const PATH_COLOR = 0x5fd4ff;

function points(positions: number[], sizes: number[], color: number, size: number, ctx: ViewContext): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  return new THREE.Points(geometry, createDiscMaterial({ color, size, uScale: ctx.uScale, uSky: ctx.uSky }));
}

export function createGround(layout: SpiralLayout, ctx: ViewContext, isPhone: boolean): THREE.Group {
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

  const group = new THREE.Group();
  group.add(points(disc, discSizes, PALETTE.ground, 0.12, ctx));
  group.add(points(trail, Array(trail.length / 3).fill(1), PATH_COLOR, 0.16, ctx));
  if (vault.length) group.add(points(vault, vaultSizes, PALETTE.vault, 0.12, ctx));
  return group;
}

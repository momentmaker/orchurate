import * as THREE from 'three';
import type { PathLayout } from './layout';
import { createDiscMaterial } from './materials';
import { PALETTE } from './seasons';
import type { ViewContext } from './tree-view';

const STEP = 0.8;

export function createGround(layout: PathLayout, ctx: ViewContext): THREE.Group {
  const xs = layout.positions.map((p) => p.x);
  const minX = Math.min(...xs) - 12;
  const maxX = Math.max(...xs) + 12;
  const positions: number[] = [];
  const sizes: number[] = [];
  for (let x = minX; x <= maxX; x += STEP) {
    for (let z = -12; z <= 16; z += STEP) {
      positions.push(x, 0, z);
      sizes.push(0.6 + 0.4 * ((z + 12) / 28));
    }
  }
  if (layout.fenceX !== null) {
    for (let z = -6; z <= 6; z += 0.35) {
      for (const y of [0.2, 0.45, 0.7]) {
        positions.push(layout.fenceX, y, z);
        sizes.push(0.9);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  const dots = new THREE.Points(geometry, createDiscMaterial({ color: PALETTE.ground, size: 0.12, uScale: ctx.uScale, uSky: ctx.uSky }));
  const group = new THREE.Group();
  group.add(dots);
  return group;
}

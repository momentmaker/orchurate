import * as THREE from 'three';
import type { OverviewProject } from '../lib/types';
import { createGlyphMaterial } from './materials';
import { PALETTE } from './seasons';
import { PATH_OFFSET, type SpiralLayout, type XZ } from './spiral';
import { markerPositions, markersFor, TODAY_MARKER } from './timeline';
import type { ViewContext } from './tree-view';

export const MARKER_GAP = 0.55;
const MARKER_HEIGHT = 0.25;
const TOWARD_CAMERA = 2.5;

export function createMarkers(scene: THREE.Scene, ctx: ViewContext, layout: SpiralLayout, projects: OverviewProject[]): THREE.Points {
  const positions: number[] = [];
  const glyphs: number[] = [];
  const place = (label: string, center: XZ, right: XZ): void => {
    const chars = Array.from(label);
    markerPositions(label, center, right, MARKER_GAP).forEach((p, i) => {
      if (/\s/.test(chars[i])) return;
      positions.push(p.x, MARKER_HEIGHT, p.z);
      glyphs.push(ctx.atlas.indexOf(chars[i]));
    });
  };
  for (const marker of markersFor(layout.order, projects)) {
    const tree = layout.positions[marker.projectIndex];
    const out = layout.outward[marker.projectIndex];
    const center = { x: tree.x + out.x * (PATH_OFFSET + TOWARD_CAMERA), z: tree.z + out.z * (PATH_OFFSET + TOWARD_CAMERA) };
    place(marker.label, center, { x: out.z, z: -out.x });
  }
  place(TODAY_MARKER, { x: 0, z: 0 }, { x: 1, z: 0 });

  const n = glyphs.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aGlyph', new THREE.Float32BufferAttribute(glyphs, 1));
  geometry.setAttribute('aBoost', new THREE.Float32BufferAttribute(new Array<number>(n).fill(0), 1));
  geometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Array<number>(n).fill(0.8), 1));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.amber, near: PALETTE.amber, uScale: ctx.uScale, uSky: ctx.uSky,
  });
  material.uniforms.uSize.value = 0.42;
  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return points;
}

import type * as THREE from 'three';

export interface DetailView {
  group: THREE.Object3D;
  points: THREE.Object3D;
  branches: THREE.Object3D;
}

export interface DetailRanges {
  branches: number;
  layers: number;
}

const DRAWN_LAYER = 0;
const SKIPPED_LAYER = 1;

export function applyPhoneDetail(views: readonly DetailView[], camera: THREE.Vector3, ranges: DetailRanges): void {
  for (const view of views) {
    const distance = view.group.position.distanceTo(camera);
    view.branches.visible = distance < ranges.branches;
    const layer = distance < ranges.layers ? DRAWN_LAYER : SKIPPED_LAYER;
    for (const child of view.group.children) {
      if (child !== view.points && child !== view.branches) child.layers.set(layer);
    }
  }
}

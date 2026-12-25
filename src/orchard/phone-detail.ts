import type * as THREE from 'three';

export interface DetailView {
  group: THREE.Object3D;
  points: THREE.Object3D;
  branches: THREE.Object3D;
}

export interface DetailRanges {
  branches: number;
  layers: number;
  nearest: number;
}

const DRAWN_LAYER = 0;
const SKIPPED_LAYER = 1;

export function applyPhoneDetail(views: readonly DetailView[], camera: THREE.Vector3, ranges: DetailRanges, forward?: THREE.Vector3): void {
  const distances = views.map((view) => view.group.position.distanceTo(camera));
  const ahead = (i: number): boolean => {
    if (!forward) return true;
    const p = views[i].group.position;
    return (p.x - camera.x) * forward.x + (p.y - camera.y) * forward.y + (p.z - camera.z) * forward.z > 0;
  };
  const nearest = new Set(
    [...distances.keys()]
      .filter(ahead)
      .sort((a, b) => distances[a] - distances[b])
      .slice(0, ranges.nearest),
  );
  views.forEach((view, i) => {
    const detailed = nearest.has(i);
    view.branches.visible = detailed && distances[i] < ranges.branches;
    const layer = detailed && distances[i] < ranges.layers ? DRAWN_LAYER : SKIPPED_LAYER;
    for (const child of view.group.children) {
      if (child !== view.points && child !== view.branches) child.layers.set(layer);
    }
  });
}

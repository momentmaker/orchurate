import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { stationPose } from '../../../src/orchard/camera';
import { createMarkers, MARKERS_LAYER, MARKER_SIZE } from '../../../src/orchard/markers-view';
import { layoutSpiral } from '../../../src/orchard/spiral';
import { fakeViewContext } from './fake-view-context';

const VISIBLE_PER_LABEL = 9;
const TREES = 5;
const project = (i: number): OverviewProject => ({
  ...seedlingOverview({ id: `p${i}`, name: `p${i}`, tagline: 't', kind: 'app', zone: 'grove', links: [] }),
  firstCommit: { t: Date.UTC(2026, i, 10) / 1000, m: 'init' },
});
const projects = Array.from({ length: TREES }, (_, i) => project(i));
const layout = layoutSpiral(projects);

const markerAt = (points: THREE.Points, k: number): { first: THREE.Vector3; last: THREE.Vector3 } => {
  const p = points.geometry.attributes.position;
  return {
    first: new THREE.Vector3().fromBufferAttribute(p, k * VISIBLE_PER_LABEL),
    last: new THREE.Vector3().fromBufferAttribute(p, (k + 1) * VISIBLE_PER_LABEL - 1),
  };
};

describe('month markers', () => {
  const points = createMarkers(new THREE.Scene(), fakeViewContext(), layout, projects, true);

  it.each([
    ['the first tree', 0],
    ['a middle tree', 2],
    ['the last tree', TREES - 1],
  ])('reads left to right from the camera at %s', (_name, walkIndex) => {
    // #given
    const { first, last } = markerAt(points, walkIndex);
    const pose = stationPose(walkIndex + 1, layout.stations, { aspect: 1.6, reducedMotion: true });
    const forward = { x: pose.lookAt[0] - pose.position[0], z: pose.lookAt[2] - pose.position[2] };
    const right = { x: -forward.z, z: forward.x };

    // #when
    const along = { x: last.x - first.x, z: last.z - first.z };

    // #then
    const length = Math.hypot(along.x, along.z) * Math.hypot(right.x, right.z);
    expect((along.x * right.x + along.z * right.z) / length).toBeGreaterThan(0.99);
  });

  it('draws at the named size and layer', () => {
    // #then
    expect((points.material as THREE.ShaderMaterial).uniforms.uSize.value).toBe(MARKER_SIZE);
    expect(points.name).toBe(MARKERS_LAYER);
  });

  it('hides the layer when asked to, as a capture does', () => {
    // #given
    const scene = new THREE.Scene();

    // #when
    const hidden = createMarkers(scene, fakeViewContext(), layout, projects, false);

    // #then
    expect(hidden.visible).toBe(false);
    expect(points.visible).toBe(true);
  });
});

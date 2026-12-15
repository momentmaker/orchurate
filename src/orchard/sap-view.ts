import * as THREE from 'three';
import { seeded } from '../lib/prng';
import type { CommitRecord } from '../lib/types';
import { createGlyphMaterial } from './materials';
import { boostEnvelope, firstDelaySeconds, flareFor, glyphVisible, leafCount, messageChars, pickCommit, pulsePhase, sapDelay, thicknessFor } from './sap';
import { PALETTE } from './seasons';
import type { TreeView, ViewContext } from './tree-view';
import { sapColor } from './tree-traits';

export interface SapView {
  update(nowSec: number, dt: number, views: TreeView[], visible: Set<number>): void;
  spawnLeaf(view: TreeView, glyphIndex: number): void;
  forget(view: TreeView): void;
  activeCount(): number;
}

interface ActiveSap {
  commit: CommitRecord;
  start: number;
  flare: number;
  visible: boolean[];
  message: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  touched: number[];
  leavesDone: boolean;
}

interface TreeSap {
  rng: () => number;
  nextAt: number;
  active: ActiveSap | null;
}

interface LeafPool {
  spawn(x: number, y: number, z: number, glyphIndex: number, tint: number): void;
  update(dt: number): void;
}

const LEAF_POOL = 600;
const LEAF_LIFE = 3;
const CHAR_GAP = 0.22;
const FALLBACK_TOUCHED = 24;

function createLeafPool(scene: THREE.Scene, ctx: ViewContext): LeafPool {
  const positions = new Float32Array(LEAF_POOL * 3);
  const velocity = new Float32Array(LEAF_POOL * 3);
  const glyph = new Float32Array(LEAF_POOL);
  const alpha = new Float32Array(LEAF_POOL);
  const age = new Float32Array(LEAF_POOL).fill(LEAF_LIFE);
  const color = new Float32Array(LEAF_POOL * 3);
  const tintColor = new THREE.Color();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aGlyph', new THREE.BufferAttribute(glyph, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(LEAF_POOL), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3).setUsage(THREE.DynamicDrawUsage));
  const material = createGlyphMaterial({
    texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: PALETTE.grove, near: PALETTE.groveNear, uScale: ctx.uScale, uSky: ctx.uSky, breeze: ctx.breeze, vertexColors: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;

  return {
    spawn(x: number, y: number, z: number, glyphIndex: number, tint: number): void {
      const i = cursor;
      cursor = (cursor + 1) % LEAF_POOL;
      positions.set([x, y, z], i * 3);
      velocity.set([(Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6], i * 3);
      glyph[i] = glyphIndex;
      age[i] = 0;
      alpha[i] = 1;
      tintColor.set(tint);
      color.set([tintColor.r, tintColor.g, tintColor.b], i * 3);
    },
    update(dt: number): void {
      for (let i = 0; i < LEAF_POOL; i++) {
        if (age[i] >= LEAF_LIFE) continue;
        age[i] += dt;
        const j = i * 3;
        velocity[j + 1] -= 1.8 * dt;
        velocity[j] += Math.sin(age[i] * 3 + i) * 0.2 * dt;
        positions[j] += velocity[j] * dt;
        positions[j + 1] = Math.max(0, positions[j + 1] + velocity[j + 1] * dt);
        positions[j + 2] += velocity[j + 2] * dt;
        if (positions[j + 1] === 0) velocity.fill(0, j, j + 3);
        alpha[i] = Math.max(0, 1 - age[i] / LEAF_LIFE);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aGlyph.needsUpdate = true;
      geometry.attributes.aAlpha.needsUpdate = true;
      geometry.attributes.aColor.needsUpdate = true;
    },
  };
}

export function createSapView(scene: THREE.Scene, ctx: ViewContext, opts: { fresh?: Set<string>; maxActive?: number } = {}): SapView {
  const fresh = opts.fresh ?? new Set<string>();
  const maxActive = opts.maxActive ?? Infinity;
  const state = new Map<TreeView, TreeSap>();
  const leaves = createLeafPool(scene, ctx);

  const ensure = (view: TreeView, now: number): TreeSap => {
    let s = state.get(view);
    if (!s) {
      const rng = seeded(view.id, 'sap');
      s = { rng, nextAt: now + firstDelaySeconds(rng, fresh.has(view.id)), active: null };
      state.set(view, s);
    }
    return s;
  };

  const spawnLeaf = (view: TreeView, glyphIndex: number): void => {
    const p = view.built.glyphPositions;
    const g = view.points.geometry.attributes.aGlyph.array as Float32Array;
    leaves.spawn(
      view.group.position.x + p[glyphIndex * 3],
      p[glyphIndex * 3 + 1],
      view.group.position.z + p[glyphIndex * 3 + 2],
      g[glyphIndex],
      view.baseFar,
    );
    window.dispatchEvent(new CustomEvent('orchard:leaf'));
  };

  const endPulse = (view: TreeView, s: TreeSap): void => {
    const active = s.active;
    if (!active) return;
    const boost = view.points.geometry.attributes.aBoost.array as Float32Array;
    for (const i of active.touched) boost[i] = 0;
    view.points.geometry.attributes.aBoost.needsUpdate = true;
    view.group.remove(active.message);
    active.message.geometry.dispose();
    active.message.material.dispose();
    s.active = null;
  };

  const startPulse = (view: TreeView, s: TreeSap, now: number): void => {
    const commit = pickCommit(view.commits, s.rng);
    if (!commit) {
      s.nextAt = Number.POSITIVE_INFINITY;
      return;
    }
    const chars = messageChars(commit.m);
    const n = chars.length;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aGlyph', new THREE.BufferAttribute(Float32Array.from(chars, (c) => ctx.atlas.indexOf(c)), 1));
    geometry.setAttribute('aBoost', new THREE.BufferAttribute(new Float32Array(n).fill(thicknessFor(commit)), 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    const material = createGlyphMaterial({
      texture: ctx.texture, cols: ctx.atlas.cols, rows: ctx.atlas.rows, far: sapColor(view.baseFar), near: sapColor(view.baseFar), uScale: ctx.uScale, uSky: ctx.uSky, breeze: ctx.breeze,
    });
    const message = new THREE.Points(geometry, material);
    message.frustumCulled = false;
    view.group.add(message);

    let touched = commit.f.flatMap((f) => view.filesToGlyphs.get(f) ?? []);
    if (touched.length === 0) {
      touched = Array.from({ length: Math.min(FALLBACK_TOUCHED, view.glyphCount) }, () => Math.floor(s.rng() * view.glyphCount));
    }
    s.active = { commit, start: now, flare: flareFor(commit), visible: chars.map(glyphVisible), message, touched, leavesDone: false };
    window.dispatchEvent(
      new CustomEvent('orchard:sap', {
        detail: {
          projectId: view.id,
          paths: commit.f.map((f) => view.files[f]).filter((p): p is string => Boolean(p)),
          size: thicknessFor(commit),
          language: view.language,
        },
      }),
    );
  };

  const stepPulse = (view: TreeView, s: TreeSap, now: number): void => {
    const active = s.active!;
    const phase = pulsePhase(now - active.start);
    const top = view.built.trunkTop[1];
    const positions = active.message.geometry.attributes.position.array as Float32Array;
    const alpha = active.message.geometry.attributes.aAlpha.array as Float32Array;
    const glyphs = view.built.glyphPositions;
    const t = phase.spread;
    for (let i = 0; i < alpha.length; i++) {
      const rising = phase.rise * (top + 1.5) - i * CHAR_GAP;
      const settled = top + 1.5 - i * CHAR_GAP;
      const y = t > 0 ? settled : rising;
      const onTrunk = y >= 0 && y <= top + 0.2;
      const target = active.touched[i % active.touched.length] * 3;
      positions.set(
        [0.12 + (glyphs[target] - 0.12) * t, y + (glyphs[target + 1] - y) * t, 0.12 + (glyphs[target + 2] - 0.12) * t],
        i * 3,
      );
      alpha[i] = active.visible[i] && onTrunk ? 1 - t * t : 0;
    }
    active.message.geometry.attributes.position.needsUpdate = true;
    active.message.geometry.attributes.aAlpha.needsUpdate = true;

    const env = boostEnvelope(phase.spread) * active.flare;
    const boost = view.points.geometry.attributes.aBoost.array as Float32Array;
    for (const i of active.touched) boost[i] = env;
    view.points.geometry.attributes.aBoost.needsUpdate = true;

    if (phase.spread > 0 && !active.leavesDone) {
      const count = leafCount(active.commit.d);
      for (let k = 0; k < count; k++) spawnLeaf(view, active.touched[k % active.touched.length]);
      active.leavesDone = true;
    }
    if (phase.done) {
      endPulse(view, s);
      s.nextAt = now + sapDelay(s.rng, fresh.has(view.id));
    }
  };

  const activeCount = (): number => {
    let n = 0;
    state.forEach((s) => {
      if (s.active) n++;
    });
    return n;
  };

  return {
    update(nowSec: number, dt: number, views: TreeView[], visible: Set<number>): void {
      let active = activeCount();
      views.forEach((view, i) => {
        const s = ensure(view, nowSec);
        if (s.active) stepPulse(view, s, nowSec);
        else if (visible.has(i) && nowSec >= s.nextAt && active < maxActive) {
          startPulse(view, s, nowSec);
          if (s.active) active++;
        }
      });
      leaves.update(dt);
    },
    spawnLeaf,
    forget(view: TreeView): void {
      const s = state.get(view);
      if (s) endPulse(view, s);
      state.delete(view);
    },
    activeCount,
  };
}

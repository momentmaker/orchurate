import * as THREE from 'three';
import { seeded } from '../lib/prng';
import { allocateSparks, BIRTHDAY_MOTES, haloAlpha, HALO_BREATH, HALO_CUTOFF, HALO_HEIGHT, HALO_RATE, HALO_SPAN, haloPointLimit, SPARKS_LAPTOP, SPARKS_PHONE } from './delights';
import { toDays } from './growth';
import { createDiscMaterial, createSparkMaterial } from './materials';
import type { OrchardHandle } from './scene';
import { mixColor, PALETTE, type SkyPhase } from './seasons';
import { walkOrder } from './spiral';
import { BIRTHDAY_GOLD, isBirthday, sparkCount } from './tree-traits';

export interface DelightsView {
  setPhase(phase: SkyPhase): void;
  animate(nowSec: number): void;
}

const HALO_SIZE = 2.15;
const SPARK_WHITE = 0.45;

function pointsOf(attributes: Record<string, { values: number[]; size: number }>, material: THREE.ShaderMaterial): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(a.values, a.size));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function createDelights(handle: OrchardHandle, now: () => Date): DelightsView {
  const { overview, views, ctx, scene } = handle;
  const today = now();
  const color = new THREE.Color();
  const birthdays = new Set(overview.projects.filter((p) => isBirthday(p, today)).map((p) => p.entry.id));
  const baseOf = (i: number): number => {
    const id = overview.projects[i].entry.id;
    const base = handle.hues.get(id) ?? PALETTE.grove;
    return birthdays.has(id) ? mixColor(base, PALETTE.gold, BIRTHDAY_GOLD) : base;
  };
  const birthOf = (i: number): number => toDays(overview.projects[i].firstCommit?.t ?? 0);

  const halo = { position: [] as number[], aSize: [] as number[], aColor: [] as number[], aPhase: [] as number[], aBirth: [] as number[] };
  views.forEach((v, i) => {
    halo.position.push(v.group.position.x, v.built.height * HALO_HEIGHT, v.group.position.z);
    halo.aSize.push(HALO_SPAN * Math.max(v.built.radius, 1.5));
    color.set(baseOf(i));
    halo.aColor.push(color.r, color.g, color.b);
    halo.aPhase.push(i * 1.3);
    halo.aBirth.push(birthOf(i));
  });
  const gl = handle.renderer.getContext();
  const maxPoint = haloPointLimit(gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | null);
  const haloMaterial = createDiscMaterial({ color: 0xffffff, size: HALO_SIZE, uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow, vertexColors: true, maxPoint, cutoff: HALO_CUTOFF });
  haloMaterial.uniforms.uTwinkle.value = HALO_BREATH;
  haloMaterial.uniforms.uRate.value = HALO_RATE;
  const halos = pointsOf(
    {
      position: { values: halo.position, size: 3 },
      aSize: { values: halo.aSize, size: 1 },
      aColor: { values: halo.aColor, size: 3 },
      aPhase: { values: halo.aPhase, size: 1 },
      aBirth: { values: halo.aBirth, size: 1 },
    },
    haloMaterial,
  );
  halos.renderOrder = -1;
  scene.add(halos);

  const order = walkOrder(overview.projects);
  const wanted = order.map((i) => sparkCount(overview.projects[i].commits, today) + (birthdays.has(overview.projects[i].entry.id) ? BIRTHDAY_MOTES : 0));
  const given = allocateSparks(wanted, handle.isPhone ? SPARKS_PHONE : SPARKS_LAPTOP);
  const spark = { position: [] as number[], aColor: [] as number[], aPhase: [] as number[], aBirth: [] as number[] };
  order.forEach((i, k) => {
    const v = views[i];
    const glyphs = v.built.glyphPositions.length / 3;
    if (glyphs === 0) return;
    const rng = seeded(v.id, 'spark');
    const gold = birthdays.has(v.id);
    for (let s = 0; s < given[k]; s++) {
      const g = Math.floor(rng() * glyphs) * 3;
      spark.position.push(v.group.position.x + v.built.glyphPositions[g], v.built.glyphPositions[g + 1], v.group.position.z + v.built.glyphPositions[g + 2]);
      color.set(gold ? PALETTE.gold : mixColor(baseOf(i), 0xffffff, SPARK_WHITE));
      spark.aColor.push(color.r, color.g, color.b);
      spark.aPhase.push(rng() * 6);
      spark.aBirth.push(birthOf(i));
    }
  });
  const sparkMaterial = createSparkMaterial({ uScale: ctx.uScale, uSky: ctx.uSky, uGrow: ctx.uGrow });
  if (spark.aBirth.length > 0) {
    scene.add(
      pointsOf(
        {
          position: { values: spark.position, size: 3 },
          aColor: { values: spark.aColor, size: 3 },
          aPhase: { values: spark.aPhase, size: 1 },
          aBirth: { values: spark.aBirth, size: 1 },
        },
        sparkMaterial,
      ),
    );
  }

  return {
    setPhase(phase: SkyPhase): void {
      haloMaterial.uniforms.uAlpha.value = haloAlpha(phase);
      handle.requestRender();
    },
    animate(nowSec: number): void {
      haloMaterial.uniforms.uTime.value = nowSec;
      sparkMaterial.uniforms.uTime.value = nowSec;
    },
  };
}

import { seeded } from '../lib/prng';
import { atmosphereFor } from './atmosphere';
import { BREEZE_IDLE, createBreeze, crossed } from './breeze';
import { PHONE_MAX_PULSES, seedlingPulse } from './sap';
import { createSapView } from './sap-view';
import { createSeasonView } from './season-view';
import type { OrchardHandle } from './scene';
import { isFresh } from './timeline';
import { isBirthday } from './tree-traits';

export function attachLife(handle: OrchardHandle, options: { now?: () => Date; capture?: boolean } = {}): void {
  const now = options.now ?? ((): Date => new Date());
  const birthdays = new Set(options.capture ? [] : handle.overview.projects.filter((p) => isBirthday(p, now())).map((p) => p.entry.id));
  const fresh = new Set(handle.overview.projects.filter((p) => isFresh(p, now())).map((p) => p.entry.id));
  const sap = createSapView(handle.scene, handle.ctx, { fresh, maxActive: handle.isPhone ? PHONE_MAX_PULSES : undefined });
  const seasons = createSeasonView(handle.scene, handle.ctx, { birthdays });
  seasons.apply(now(), handle.views);
  const breeze = createBreeze();
  const leafRng = seeded('gust-leaves');
  const u = handle.ctx.breeze;
  let previousFront = Number.NEGATIVE_INFINITY;
  let gustId = -1;
  const autumn = (): boolean => atmosphereFor(now()).season === 'autumn';
  document.body.dataset.sap = '0';

  handle.onViewReplaced((oldView, newView) => {
    sap.forget(oldView);
    seasons.forget(oldView);
    seasons.applyTo(newView);
  });

  handle.onFrame((nowSec, dt, visible) => {
    const g = breeze.update(nowSec, handle.camera.position.x, handle.camera.position.z);
    u.uBreeze.value.set(g.dirX, g.dirZ, g.front, g.strength);
    u.uBreezeOrigin.value.set(g.originX, g.originZ);
    u.uBreezeIdle.value = BREEZE_IDLE;
    u.uBreezeTime.value = nowSec;
    if (g.id !== gustId) {
      gustId = g.id;
      previousFront = Number.NEGATIVE_INFINITY;
    }
    if (g.strength > 0 && autumn()) {
      for (const i of visible) {
        const view = handle.views[i];
        if (!crossed(g, previousFront, view.group.position.x, view.group.position.z) || view.glyphCount === 0) continue;
        const count = 2 + Math.floor(leafRng() * 3);
        for (let k = 0; k < count; k++) sap.spawnLeaf(view, Math.floor(leafRng() * view.glyphCount));
      }
    }
    previousFront = g.front;
    sap.update(nowSec, dt, handle.views, visible);
    seasons.update(nowSec, dt, handle.views, visible, sap.spawnLeaf);
    for (const view of handle.views) {
      if (!view.seedling) continue;
      const boost = view.points.geometry.attributes.aBoost;
      (boost.array as Float32Array).fill(seedlingPulse(nowSec));
      boost.needsUpdate = true;
    }
    document.body.dataset.sap = String(sap.activeCount());
  });
}

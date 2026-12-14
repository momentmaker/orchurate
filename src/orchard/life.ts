import { PHONE_MAX_PULSES, seedlingPulse } from './sap';
import { createSapView } from './sap-view';
import { createSeasonView } from './season-view';
import type { OrchardHandle } from './scene';
import { isFresh } from './timeline';

export function attachLife(handle: OrchardHandle, options: { now: () => Date } = { now: () => new Date() }): void {
  const fresh = new Set(handle.overview.projects.filter((p) => isFresh(p, options.now())).map((p) => p.entry.id));
  const sap = createSapView(handle.scene, handle.ctx, { fresh, maxActive: handle.isPhone ? PHONE_MAX_PULSES : undefined });
  const seasons = createSeasonView(handle.scene, handle.ctx);
  seasons.apply(options.now(), handle.views);
  document.body.dataset.sap = '0';

  handle.onViewReplaced((oldView, newView) => {
    sap.forget(oldView);
    seasons.forget(oldView);
    seasons.applyTo(newView);
  });

  handle.onFrame((nowSec, dt, visible) => {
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

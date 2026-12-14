import type { ProjectDetail } from '../lib/types';

export interface DetailLoader {
  load(id: string): Promise<ProjectDetail | null>;
}

export function createDetailLoader(fetchJson: (url: string) => Promise<unknown>): DetailLoader {
  const cache = new Map<string, Promise<ProjectDetail | null>>();
  return {
    load(id: string): Promise<ProjectDetail | null> {
      let pending = cache.get(id);
      if (!pending) {
        pending = fetchJson(`/data/${id}.json`)
          .then((data) => data as ProjectDetail)
          .catch((err: unknown) => {
            console.warn(`orchard: detail for ${id} unavailable; keeping the overview tree`, err);
            return null;
          });
        cache.set(id, pending);
      }
      return pending;
    },
  };
}

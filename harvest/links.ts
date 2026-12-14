import type { ProjectEntry } from '../src/lib/types';
import type { FetchFn } from './github';

export async function checkLinks(entries: ProjectEntry[], fetchFn: FetchFn, timeoutMs = 10_000): Promise<string[]> {
  const warnings: string[] = [];
  for (const entry of entries) {
    const urls = [entry.url, ...entry.links.map((l) => l.url)].filter((u): u is string => Boolean(u));
    for (const url of urls) {
      try {
        const res = await fetchFn(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
        if (res.status >= 400) warnings.push(`${entry.id}: ${url} answered ${res.status}`);
      } catch (err) {
        warnings.push(`${entry.id}: ${url} unreachable (${(err as Error).message})`);
      }
    }
  }
  return warnings;
}

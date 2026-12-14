import { languageOf } from '../lib/languages';
import { hashString } from '../lib/prng';
import type { Season, SkyPhase } from '../orchard/seasons';

export const PENTATONIC_C4 = [261.63, 293.66, 329.63, 392.0, 440.0];
export const LANGUAGE_DEGREES: Record<string, number> = {
  TypeScript: 0, JavaScript: 1, Rust: 2, Python: 3, Swift: 4, Go: 5, CSS: 6, HTML: 7, Kotlin: 8,
};
export const MASTER_GAIN = 0.35;
export const LEAF_TICKS_PER_SECOND = 6;
const BIRDS: Record<SkyPhase, number> = { dawn: 12, day: 4, dusk: 1, night: 0 };

export function noteFrequency(degree: number): number {
  const octave = Math.floor(degree / 5);
  return PENTATONIC_C4[((degree % 5) + 5) % 5] * 2 ** octave;
}

export function degreeForLanguage(language: string | null): number | null {
  return language !== null && language in LANGUAGE_DEGREES ? LANGUAGE_DEGREES[language] : null;
}

export function degreeForPath(path: string): number {
  const known = degreeForLanguage(languageOf(path));
  if (known !== null) return known;
  const base = path.split('/').pop() ?? path;
  const dot = base.lastIndexOf('.');
  return hashString(dot > 0 ? base.slice(dot + 1).toLowerCase() : base) % 10;
}

export function sapDegree(paths: string[], fallbackLanguage: string | null): number {
  if (paths.length === 0) return degreeForLanguage(fallbackLanguage) ?? 0;
  const counts = new Map<number, number>();
  for (const path of paths) {
    const degree = degreeForPath(path);
    counts.set(degree, (counts.get(degree) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

export function sapGain(size: number): number {
  return 0.15 + 0.35 * Math.min(1, Math.max(0, size));
}

export function birdsPerMinute(phase: SkyPhase): number {
  return BIRDS[phase];
}

export function cricketsOn(phase: SkyPhase, season: Season): boolean {
  return phase === 'night' && (season === 'summer' || season === 'autumn');
}

export function rustleFrequency(id: string): number {
  return 300 + (hashString(id) % 900);
}

export interface LeafLimiter {
  allow(nowMs: number): boolean;
}

export function createLeafLimiter(maxPerSecond = LEAF_TICKS_PER_SECOND): LeafLimiter {
  const times: number[] = [];
  return {
    allow(nowMs: number): boolean {
      while (times.length > 0 && nowMs - times[0] >= 1000) times.shift();
      if (times.length >= maxPerSecond) return false;
      times.push(nowMs);
      return true;
    },
  };
}

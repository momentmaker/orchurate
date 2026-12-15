export const INTRO_MS = 4000;
export const INTRO_KEY = 'orchurate:grown-in';

export function introWanted(o: { reducedMotion: boolean; landing: boolean; grownBefore: boolean }): boolean {
  return !o.reducedMotion && o.landing && !o.grownBefore;
}

export function grownBefore(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return storage?.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGrown(storage: Pick<Storage, 'setItem'> | null): void {
  try {
    storage?.setItem(INTRO_KEY, '1');
  } catch {
    return;
  }
}

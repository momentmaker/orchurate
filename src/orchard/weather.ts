import type { Season, SkyPhase } from './seasons';

export type WeatherKind = 'snow' | 'petals' | 'fireflies' | 'pollen' | 'leaves';

export interface WeatherStyle {
  glyphs: string[];
  far: number;
  near: number;
  fall: number;
  sway: number;
  blink: boolean;
  size: number;
  low: boolean;
}

export const WEATHER_RADIUS = 26;
export const WEATHER_HEIGHT = 18;
export const WEATHER_TEXT = "*·~,'";
const LAPTOP_COUNT = 600;
const PHONE_COUNT = 200;

export const WEATHER_STYLES: Record<WeatherKind, WeatherStyle> = {
  snow: { glyphs: ['*', '·'], far: 0xdff4ff, near: 0xeafdff, fall: 0.6, sway: 0.4, blink: false, size: 0.22, low: false },
  petals: { glyphs: ['·', '*'], far: 0xff8fcb, near: 0xffc4e4, fall: 0.35, sway: 0.9, blink: false, size: 0.2, low: false },
  fireflies: { glyphs: ['·'], far: 0xffbf47, near: 0xffd98a, fall: 0, sway: 0.5, blink: true, size: 0.3, low: true },
  pollen: { glyphs: ['·'], far: 0xfff1a8, near: 0xfff1a8, fall: 0.08, sway: 0.3, blink: false, size: 0.14, low: false },
  leaves: { glyphs: ['~', ',', "'", '*'], far: 0xff5ab4, near: 0xffbf47, fall: 0.9, sway: 1.2, blink: false, size: 0.24, low: false },
};

export function weatherFor(season: Season, phase: SkyPhase): WeatherKind {
  if (season === 'winter') return 'snow';
  if (season === 'spring') return 'petals';
  if (season === 'autumn') return 'leaves';
  return phase === 'dusk' || phase === 'night' ? 'fireflies' : 'pollen';
}

export function weatherCount(kind: WeatherKind, isPhone: boolean, reducedMotion: boolean): number {
  if (reducedMotion && kind === 'fireflies') return 0;
  const base = isPhone ? PHONE_COUNT : LAPTOP_COUNT;
  return kind === 'pollen' ? Math.round(base * 0.4) : base;
}

export function weatherDensity(quality: number): number {
  return Math.min(1, Math.max(0, (quality - 0.5) / 0.5));
}

export function wrapScale(distance: number, radius: number): number {
  if (distance <= radius) return 1;
  const span = radius * 2;
  return (((distance + radius) % span) - radius) / distance;
}

export const MOTE_SHARE = 0.15;
export const MOTE_COLOR = 0xffd98a;
const GOLDEN = 0.6180339887;

export function moteShare(kind: WeatherKind, phase: SkyPhase, reducedMotion: boolean): number {
  if (reducedMotion || kind === 'fireflies') return 0;
  return phase === 'dawn' || phase === 'dusk' ? MOTE_SHARE : 0;
}

export function isMote(index: number, share: number): boolean {
  return ((index * GOLDEN) % 1) < share;
}

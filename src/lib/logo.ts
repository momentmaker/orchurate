import { seeded } from './prng';

export interface LogoDot {
  x: number;
  y: number;
  r: number;
  fill: string;
  opacity: number;
}

export const SMALL_DOTS = 24;
export const LARGE_DOTS = 170;
const CYAN = '#7df9ff';
const WHITE = '#eafdff';
const AMBER = '#ffbf47';
const BACKGROUND = '#03060c';

export function logoDots(variant: 'large' | 'small'): LogoDot[] {
  const dots: LogoDot[] = [];
  if (variant === 'small') {
    for (let i = 0; i < SMALL_DOTS; i++) {
      const a = (i / SMALL_DOTS) * Math.PI * 2;
      const ring = i % 2 === 0 ? 16 : 9;
      dots.push({ x: 32 + Math.cos(a) * ring, y: 27 + Math.sin(a) * ring * 0.9, r: 3.2, fill: i % 3 === 0 ? WHITE : CYAN, opacity: 1 });
    }
    return dots;
  }
  const rng = seeded('orchurate-logo', variant);
  while (dots.length < LARGE_DOTS) {
    const u = rng() * 2 - 1;
    const v = rng() * 2 - 1;
    const w = rng() * 2 - 1;
    const r2 = u * u + v * v + w * w;
    if (r2 > 1 || r2 < 0.38) continue;
    const depth = (w + 1) / 2;
    dots.push({
      x: 32 + u * 22,
      y: 28 + v * 22,
      r: 0.9 + depth * 1.1,
      fill: depth > 0.7 ? WHITE : CYAN,
      opacity: Math.round((0.5 + depth * 0.5) * 100) / 100,
    });
  }
  return dots;
}

export function logoSvg(variant: 'large' | 'small', options: { background?: boolean } = {}): string {
  const dots = logoDots(variant)
    .map((d) => `<circle cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${d.r.toFixed(2)}" fill="${d.fill}" opacity="${d.opacity}"/>`)
    .join('');
  const background = options.background ? `<rect width="64" height="64" rx="14" fill="${BACKGROUND}"/>` : '';
  const trunk = variant === 'small' ? `<rect x="29.5" y="44" width="5" height="16" fill="${CYAN}"/>` : `<rect x="30.8" y="48" width="2.4" height="12" fill="${CYAN}"/>`;
  const fruit = variant === 'small' ? `<circle cx="45" cy="15" r="6" fill="${AMBER}"/>` : `<circle cx="44" cy="18" r="3.8" fill="${AMBER}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${background}${dots}${trunk}${fruit}</svg>`;
}

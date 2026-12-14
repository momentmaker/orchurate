export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

export const PALETTE = {
  grove: 0x7df9ff,
  groveNear: 0xeafdff,
  vault: 0xb388ff,
  vaultNear: 0xefe4ff,
  amber: 0xffbf47,
  gold: 0xfff1a8,
  ground: 0x2a8fb8,
  background: 0x03060c,
} as const;

export const SEASON_STYLE: Record<Season, { tint: number; mix: number; particle: 'blossom' | 'none' | 'drift' | 'frost'; particleColor: number }> = {
  spring: { tint: 0x7df9ff, mix: 0, particle: 'blossom', particleColor: 0xff8fcb },
  summer: { tint: 0xffd27a, mix: 0.25, particle: 'none', particleColor: 0xffd27a },
  autumn: { tint: 0xff5ab4, mix: 0.3, particle: 'drift', particleColor: 0xff9a5a },
  winter: { tint: 0xbfe6ff, mix: 0.35, particle: 'frost', particleColor: 0xdff4ff },
};

export const SKY: Record<SkyPhase, { top: number; bottom: number; brightness: number }> = {
  dawn: { top: 0x0b1430, bottom: 0x3a2a4a, brightness: 0.85 },
  day: { top: 0x061226, bottom: 0x0d2240, brightness: 1 },
  dusk: { top: 0x0a0f2a, bottom: 0x3a1f3a, brightness: 0.85 },
  night: { top: 0x020409, bottom: 0x050a18, brightness: 0.7 },
};

export function seasonFor(d: Date): Season {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 320 && md <= 620) return 'spring';
  if (md >= 621 && md <= 921) return 'summer';
  if (md >= 922 && md <= 1220) return 'autumn';
  return 'winter';
}

export function skyFor(d: Date): SkyPhase {
  const h = d.getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function mixColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => {
    const x = (a >> shift) & 0xff;
    const y = (b >> shift) & 0xff;
    return Math.round(x + (y - x) * t) << shift;
  };
  return ch(16) | ch(8) | ch(0);
}

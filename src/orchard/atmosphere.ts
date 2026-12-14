import { seasonFor, skyFor, type Season, type SkyPhase } from './seasons';

export const SYNODIC_DAYS = 29.530588;
export const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;
const MOON_RISE_HOUR = 17;
const MOON_WINDOW_HOURS = 14;

export interface MoonState {
  phase: number;
  illumination: number;
  visible: boolean;
  azimuthDeg: number;
  elevationDeg: number;
}

export interface Atmosphere {
  phase: SkyPhase;
  season: Season;
  starAlpha: number;
  starTint: number;
  auroraAlpha: number;
  auroraColors: [number, number];
  forestBrightness: number;
  fogColor: number;
  fogDensity: number;
  moon: MoonState;
}

const STAR_ALPHA: Record<SkyPhase, number> = { dawn: 0.3, day: 0.05, dusk: 0.3, night: 1 };
const AURORA_ALPHA: Record<SkyPhase, number> = { dawn: 0.5, day: 0.15, dusk: 0.5, night: 1 };
const FOREST_BRIGHTNESS: Record<SkyPhase, number> = { dawn: 0.8, day: 1, dusk: 0.8, night: 0.6 };
const FOG_COLOR: Record<SkyPhase, number> = { dawn: 0xc98aa6, day: 0x8fb3c9, dusk: 0xd99a52, night: 0x1b2a4a };
const AURORA_COLORS: Record<Season, [number, number]> = {
  spring: [0x7df9ff, 0xff8fcb],
  summer: [0xffd27a, 0xffe9b0],
  autumn: [0xff5ab4, 0xb388ff],
  winter: [0xbfe6ff, 0xe8f6ff],
};

export function moonPhase(d: Date): number {
  const days = (d.getTime() - REFERENCE_NEW_MOON_MS) / DAY_MS;
  return (((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS) / SYNODIC_DAYS;
}

export function moonIllumination(phase: number): number {
  return (1 - Math.cos(2 * Math.PI * phase)) / 2;
}

export function moonState(d: Date): MoonState {
  const phase = moonPhase(d);
  const hours = d.getHours() + d.getMinutes() / 60;
  const sinceRise = (hours - MOON_RISE_HOUR + 24) % 24;
  const visible = sinceRise <= MOON_WINDOW_HOURS;
  const progress = Math.min(sinceRise, MOON_WINDOW_HOURS) / MOON_WINDOW_HOURS;
  return {
    phase,
    illumination: moonIllumination(phase),
    visible,
    azimuthDeg: -60 + 120 * progress,
    elevationDeg: 35 * Math.sin(Math.PI * progress),
  };
}

export function atmosphereFor(d: Date): Atmosphere {
  const phase = skyFor(d);
  const season = seasonFor(d);
  const winter = season === 'winter';
  return {
    phase,
    season,
    starAlpha: Math.min(1, STAR_ALPHA[phase] * (winter ? 1.2 : 1)),
    starTint: winter ? 0xcfe8ff : 0xe8eeff,
    auroraAlpha: AURORA_ALPHA[phase],
    auroraColors: AURORA_COLORS[season],
    forestBrightness: FOREST_BRIGHTNESS[phase],
    fogColor: FOG_COLOR[phase],
    fogDensity: season === 'autumn' || winter ? 0.4 : 0.25,
    moon: moonState(d),
  };
}

const PHASE_NAMES = [
  'new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent',
];

export function moonPhaseName(phase: number): string {
  if (!Number.isFinite(phase)) return PHASE_NAMES[0];
  const wrapped = ((phase % 1) + 1) % 1;
  return PHASE_NAMES[Math.round(wrapped * 8) % 8];
}

import { hashString, mulberry32 } from '../lib/prng';
import type { OverviewProject } from '../lib/types';
import { newestCommit } from '../orchard/timeline';
import { degreeForLanguage } from './score';

export interface Timbre {
  wave: OscillatorType;
  fmRatio: number;
  fmDepth: number;
  cutoff: number;
  q: number;
  attack: number;
  decay: number;
}

export interface Voice {
  id: string;
  root: number;
  degrees: number[];
  steps: number;
  pulses: number;
  rotation: number;
  register: number;
  timbre: Timbre;
  stepSeconds: number;
}

export interface VoiceLevel {
  index: number;
  level: number;
  pan: number;
}

export const VOICE_BPM = 72;
export const STEP_CHOICES = [8, 12, 16] as const;
export const VOICE_RANGE = 1.5;
export const CLEARING_LEVEL = 0.25;
export const MAX_VOICES = 2;
const DAY = 86_400;
const RECENT_DAYS = 90;
const BRIGHT_DAYS = 120;

const FAMILIES: Array<Omit<Timbre, 'cutoff'>> = [
  { wave: 'sine', fmRatio: 2, fmDepth: 0.6, q: 0.7, attack: 0.01, decay: 1.4 },
  { wave: 'triangle', fmRatio: 1, fmDepth: 0, q: 1.2, attack: 0.005, decay: 0.5 },
  { wave: 'square', fmRatio: 1, fmDepth: 0, q: 4, attack: 0.02, decay: 0.7 },
  { wave: 'sine', fmRatio: 3.5, fmDepth: 1.4, q: 0.9, attack: 0.002, decay: 0.9 },
  { wave: 'sawtooth', fmRatio: 1, fmDepth: 0, q: 2, attack: 0.08, decay: 1.8 },
];

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function euclid(pulses: number, steps: number, rotation = 0): boolean[] {
  const pattern = Array.from({ length: steps }, (_, i) => (i * pulses) % steps < pulses);
  const r = ((rotation % steps) + steps) % steps;
  return [...pattern.slice(steps - r), ...pattern.slice(0, steps - r)];
}

export function voiceFor(project: OverviewProject, now: Date): Voice {
  const rng = mulberry32(hashString(project.entry.id));
  const root = Math.floor(rng() * 5);
  const cellLength = 4 + Math.floor(rng() * 3);
  const cell = Array.from({ length: cellLength }, () => root + Math.floor(rng() * 7) - 2);
  const steps = STEP_CHOICES[Math.floor(rng() * STEP_CHOICES.length)];
  const family = degreeForLanguage(project.languages[0] ?? null) ?? Math.floor(rng() * 10);
  const base = FAMILIES[family % FAMILIES.length];
  const fmRatio = base.fmRatio * (1 + (rng() - 0.5) * 0.1);

  const nowSec = now.getTime() / 1000;
  const recent = project.commits.filter((c) => nowSec - c.t <= RECENT_DAYS * DAY).length;
  const pulses = clamp(2 + Math.round(Math.log2(1 + recent)), 2, steps - 1);
  const lines = project.tree?.lines ?? 0;
  const register = lines > 50_000 ? -1 : lines > 5_000 ? 0 : 1;
  const newest = newestCommit(project);
  const days = newest === null ? 365 : (nowSec - newest) / DAY;
  const brightness = clamp(1 - days / BRIGHT_DAYS, 0.15, 1);

  const newestMessage = project.commits.find((c) => c.t === newest)?.m ?? '';
  const variation = hashString(`${newest ?? 0}:${newestMessage}`);
  const shift = (variation >>> 8) % cellLength;
  return {
    id: project.entry.id,
    root,
    degrees: [...cell.slice(shift), ...cell.slice(0, shift)],
    steps,
    pulses,
    rotation: variation % steps,
    register,
    timbre: { ...base, fmRatio, cutoff: 400 + brightness * 3600 },
    stepSeconds: ((60 / VOICE_BPM) * 4) / steps,
  };
}

export function voiceMix(t: number, stationOf: number[], stationCount: number, screenX: number[]): VoiceLevel[] {
  const pan = (i: number): number => Math.round(clamp((screenX[i] ?? 0) * 0.8, -0.8, 0.8) * 1000) / 1000;
  if (t < 0.5) return [];
  if (t > stationCount - 1.5) return stationOf.map((_, index) => ({ index, level: CLEARING_LEVEL, pan: pan(index) }));
  return stationOf
    .map((station, index) => ({ index, d: Math.abs(station - t) }))
    .filter(({ d }) => d < VOICE_RANGE)
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_VOICES)
    .map(({ index, d }) => ({ index, level: 1 - d / VOICE_RANGE, pan: pan(index) }));
}

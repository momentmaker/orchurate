import type { CommitRecord } from '../lib/types';

export const RISE_SECONDS = 1.6;
export const SPREAD_SECONDS = 1.6;
export const TAIL_SECONDS = 0.6;
export const PHONE_MAX_PULSES = 2;
const MAX_LEAVES = 40;
const FRESH_PACE = 0.5;
const FIRST_DELAY_BASE = 1;
const FIRST_DELAY_SPREAD = 4;

const pace = (fresh: boolean): number => (fresh ? FRESH_PACE : 1);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function flareFor(c: CommitRecord): number {
  return c.a <= 0 ? 0 : Math.min(1, Math.max(0.15, Math.log10(1 + c.a) / 3));
}

export function thicknessFor(c: CommitRecord): number {
  return Math.min(1, 0.3 + Math.log10(1 + c.a + c.d) / 5);
}

export function glyphVisible(c: string): boolean {
  return !/\s/.test(c);
}

export function seedlingPulse(seconds: number): number {
  return 0.35 + 0.35 * Math.sin(seconds * 2);
}

export function nextDelaySeconds(rng: () => number): number {
  return 4 + rng() * 4;
}

export function pickCommit(commits: CommitRecord[], rng: () => number): CommitRecord | null {
  return commits.length ? commits[Math.floor(rng() * commits.length)] : null;
}

export interface PulsePhase {
  rise: number;
  spread: number;
  done: boolean;
}

export function pulsePhase(elapsed: number): PulsePhase {
  return {
    rise: clamp01(elapsed / RISE_SECONDS),
    spread: clamp01((elapsed - RISE_SECONDS) / SPREAD_SECONDS),
    done: elapsed >= RISE_SECONDS + SPREAD_SECONDS + TAIL_SECONDS,
  };
}

export function boostEnvelope(spread: number): number {
  return spread <= 0 ? 0 : Math.sin(Math.PI * spread);
}

export function leafCount(deleted: number): number {
  return deleted <= 0 ? 0 : Math.min(MAX_LEAVES, 1 + Math.round(deleted / 10));
}

export function messageChars(message: string, max = 48): string[] {
  return Array.from(message).slice(0, max);
}

export function sapDelay(rng: () => number, fresh: boolean): number {
  return nextDelaySeconds(rng) * pace(fresh);
}

export function firstDelaySeconds(rng: () => number, fresh: boolean): number {
  return FIRST_DELAY_BASE + rng() * FIRST_DELAY_SPREAD * pace(fresh);
}

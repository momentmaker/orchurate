import type { CommitRecord, OverviewProject } from '../lib/types';
import { mixColor, PALETTE } from './seasons';

export const HUE_FROM = 172;
export const HUE_SPAN = 128;
export const GOLDEN = 0.6180339887;
export const TREE_LIGHTNESS = 0.74;
export const NEAR_MIX = 0.8;
export const SAP_TREE_MIX = 0.4;
export const BIRTHDAY_GOLD = 0.55;
export const RECENT_DAYS = 7;
export const SPARK_MAX = 10;
export const SPARK_FACTOR = 1.4;
export const RELEASE_HOURS = 24;
const DAY = 86_400;

function hslColor(hue: number, saturation: number, lightness: number): number {
  const a = saturation * Math.min(lightness, 1 - lightness);
  const channel = (n: number): number => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}

const byId = (a: OverviewProject, b: OverviewProject): number => (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0);

export function plantingOrder(projects: OverviewProject[]): OverviewProject[] {
  const grove = projects.filter((p) => p.entry.zone === 'grove');
  const planted = grove.filter((p) => p.firstCommit !== null).sort((a, b) => a.firstCommit!.t - b.firstCommit!.t || byId(a, b));
  const waiting = grove.filter((p) => p.firstCommit === null).sort(byId);
  return [...planted, ...waiting];
}

export function hueAt(i: number): number {
  return HUE_FROM + HUE_SPAN * ((i * GOLDEN) % 1);
}

export function treeColorAt(i: number): number {
  return hslColor(hueAt(i), 1, TREE_LIGHTNESS);
}

export function treeNear(color: number): number {
  return mixColor(color, 0xffffff, NEAR_MIX);
}

export function sapColor(base: number): number {
  return mixColor(PALETTE.amber, base, SAP_TREE_MIX);
}

export function cssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export function treeHues(projects: OverviewProject[]): Map<string, number> {
  const hues = new Map(plantingOrder(projects).map((p, i) => [p.entry.id, treeColorAt(i)]));
  for (const p of projects) if (p.entry.zone === 'vault') hues.set(p.entry.id, PALETTE.vault);
  return hues;
}

const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function celebratedIn(year: number, month: number, day: number): { month: number; day: number } {
  return month === 1 && day === 29 && !isLeap(year) ? { month: 1, day: 28 } : { month, day };
}

export function ageOn(p: OverviewProject, date: Date): number | null {
  if (!p.firstCommit) return null;
  const b = new Date(p.firstCommit.t * 1000);
  const year = date.getUTCFullYear();
  const c = celebratedIn(year, b.getUTCMonth(), b.getUTCDate());
  const before = date.getUTCMonth() < c.month || (date.getUTCMonth() === c.month && date.getUTCDate() < c.day);
  return Math.max(0, year - b.getUTCFullYear() - (before ? 1 : 0));
}

export function isBirthday(p: OverviewProject, date: Date): boolean {
  if (!p.firstCommit) return false;
  const b = new Date(p.firstCommit.t * 1000);
  const c = celebratedIn(date.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return date.getUTCMonth() === c.month && date.getUTCDate() === c.day && (ageOn(p, date) ?? 0) >= 1;
}

export function recentCommitCount(commits: CommitRecord[], now: Date): number {
  const end = now.getTime() / 1000;
  return commits.filter((c) => c.t > end - RECENT_DAYS * DAY && c.t <= end).length;
}

export function sparkCount(commits: CommitRecord[], now: Date): number {
  const n = recentCommitCount(commits, now);
  return n === 0 ? 0 : Math.min(SPARK_MAX, Math.ceil(SPARK_FACTOR * Math.sqrt(n)));
}

export function releasedWithin(projects: OverviewProject[], now: Date): boolean {
  const end = now.getTime();
  return projects.some((p) =>
    p.releases.some((r) => {
      const t = Date.parse(r.date);
      return Number.isFinite(t) && t <= end && end - t <= RELEASE_HOURS * 3_600_000;
    }),
  );
}

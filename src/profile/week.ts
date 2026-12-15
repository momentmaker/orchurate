import { ageOn, isBirthday } from '../orchard/tree-traits';
import { commitsOf, type ProfileInput } from './input';
import { escapeXml } from './svg';

export const WEEK_DAYS = 7;
export const WEEK_MAX_ITEMS = 3;
const DAY_SECONDS = 86_400;
const LABEL = '**This week in the orchard:**';

export function escapeMarkdown(s: string): string {
  return escapeXml(s).replace(/[\\`*_[\]]/g, (c) => `\\${c}`);
}

export function weekItems(input: ProfileInput): string[] {
  const now = input.date.getTime() / 1000;
  const from = now - WEEK_DAYS * DAY_SECONDS;
  const inWeek = (t: number): boolean => t > from && t <= now;
  const birthdays: string[] = [];
  const sprouted: string[] = [];
  const changes: { text: string; size: number }[] = [];
  for (const p of input.overview.projects) {
    const name = escapeMarkdown(p.entry.name);
    if (isBirthday(p, input.date)) birthdays.push(`${name} turns ${ageOn(p, input.date)} today`);
    if (p.firstCommit && inWeek(p.firstCommit.t)) {
      sprouted.push(`${name} sprouted`);
      continue;
    }
    const net = commitsOf(input, p)
      .filter((c) => inWeek(c.t))
      .reduce((n, c) => n + c.a - c.d, 0);
    if (net > 0) changes.push({ text: `${name} grew ${net.toLocaleString('en-US')} lines`, size: net });
    if (net < 0) changes.push({ text: `${name} was pruned by ${(-net).toLocaleString('en-US')} lines`, size: -net });
  }
  changes.sort((a, b) => b.size - a.size);
  const seeds = input.overview.guestbook.filter((s) => inWeek(Date.parse(s.createdAt) / 1000)).length;
  const seedItem = seeds === 0 ? [] : [`${seeds} new ${seeds === 1 ? 'seed' : 'seeds'} planted`];
  const projectItems = [...birthdays, ...sprouted, ...changes.map((c) => c.text)].slice(0, WEEK_MAX_ITEMS - seedItem.length);
  return [...projectItems, ...seedItem];
}

export function weekLine(input: ProfileInput): string {
  const items = weekItems(input);
  return `${LABEL} ${items.length ? items.join(' · ') : 'a quiet week.'}`;
}

import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { ageOn, isBirthday } from '../orchard/tree-traits';

export function birthdayText(age: number): string {
  return `turns ${age} today`;
}

export function tendedLine(age: number | null, tended: string): string {
  return age === null ? tended : `${birthdayText(age)} · ${tended}`;
}

export function initBirthdays(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const ages = new Map<string, number>();
  for (const p of handle.overview.projects) {
    if (!isBirthday(p, now())) continue;
    const age = ageOn(p, now()) ?? 0;
    ages.set(p.entry.id, age);
    const slot = doc.querySelector<HTMLElement>(`#panel-${CSS.escape(p.entry.id)} .panel-birthday`);
    if (slot) {
      slot.textContent = birthdayText(age);
      slot.hidden = false;
    }
  }
  if (ages.size === 0) return;
  const tended = doc.getElementById('caption-tended');
  const mark = ({ id }: StationDetail): void => {
    if (!tended || id === null || !ages.has(id) || tended.textContent?.startsWith('turns ')) return;
    tended.textContent = tendedLine(ages.get(id)!, tended.textContent ?? '');
  };
  window.addEventListener('orchard:station', (e) => queueMicrotask(() => mark((e as CustomEvent<StationDetail>).detail)));
  mark(handle.currentStation());
}

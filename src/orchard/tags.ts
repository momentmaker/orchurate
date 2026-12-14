import type { OverviewProject } from '../lib/types';

export function createTags(host: HTMLElement, projects: OverviewProject[]): HTMLElement[] {
  return projects.map((p) => {
    const el = p.entry.url ? document.createElement('a') : document.createElement('span');
    if (el instanceof HTMLAnchorElement) {
      el.href = p.entry.url!;
      el.textContent = `${p.entry.name} ↗`;
    } else {
      el.textContent = `${p.entry.name} · germinating`;
    }
    el.className = ['tag', p.entry.url ? '' : 'seed', p.entry.zone === 'vault' ? 'vault' : ''].filter(Boolean).join(' ');
    el.dataset.project = p.entry.id;
    el.hidden = true;
    host.appendChild(el);
    return el;
  });
}

export function placeTag(el: HTMLElement, x: number, y: number, visible: boolean): void {
  el.hidden = !visible;
  if (visible) el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
}

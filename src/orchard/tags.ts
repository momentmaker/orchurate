import type { OverviewProject } from '../lib/types';

export function createTags(host: HTMLElement, projects: OverviewProject[]): HTMLElement[] {
  return projects.map((p) => {
    const el = p.entry.url ? document.createElement('a') : document.createElement('span');
    if (el instanceof HTMLAnchorElement) {
      el.href = p.entry.url!;
      el.textContent = `${p.entry.name} ↗`;
    } else {
      el.textContent = `${p.entry.name} · GERMINATING`;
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

export interface SafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const PHONE_WIDTH = 720;

export function tagInsets(width: number): SafeInsets {
  return width <= PHONE_WIDTH ? { top: 56, right: 70, bottom: 200, left: 70 } : { top: 64, right: 90, bottom: 80, left: 90 };
}

export function clampToSafe(x: number, y: number, w: number, h: number, insets: SafeInsets): { x: number; y: number } {
  return {
    x: Math.min(w - insets.right, Math.max(insets.left, x)),
    y: Math.min(h - insets.bottom, Math.max(insets.top, y)),
  };
}

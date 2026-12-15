import type { OverviewProject } from '../lib/types';
import { cssHex } from './tree-traits';

export function createTags(host: HTMLElement, projects: OverviewProject[], hues: ReadonlyMap<string, number>): HTMLElement[] {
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
    const hue = hues.get(p.entry.id);
    if (hue !== undefined) el.style.setProperty('--tree', cssHex(hue));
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

const PHONE_INSETS: Readonly<SafeInsets> = { top: 56, right: 70, bottom: 200, left: 70 };
const WIDE_INSETS: Readonly<SafeInsets> = { top: 64, right: 90, bottom: 80, left: 90 };

export function tagInsets(width: number): Readonly<SafeInsets> {
  return width <= PHONE_WIDTH ? PHONE_INSETS : WIDE_INSETS;
}

export function clampToSafe(
  x: number, y: number, w: number, h: number, insets: SafeInsets, out = { x: 0, y: 0 },
): { x: number; y: number } {
  out.x = Math.min(w - insets.right, Math.max(insets.left, x));
  out.y = Math.min(h - insets.bottom, Math.max(insets.top, y));
  return out;
}

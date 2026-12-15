import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { tagInsets } from '../orchard/tags';
import { projectIndexAt } from '../orchard/walk';
import { cssHex } from '../orchard/tree-traits';
import { captionFor, leaderLine, placeCaption } from './caption-layout';

const PHONE_QUERY = '(max-width: 720px)';
const FADE_CLASS = 'caption-fade';

function setLink(link: HTMLAnchorElement, href: string | null): void {
  link.hidden = href === null;
  if (href === null) link.removeAttribute('href');
  else link.href = href;
}

function required<T extends HTMLElement>(doc: Document, id: string): T {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`caption markup is missing #${id}`);
  return el as T;
}

export function initCaption(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const card = required<HTMLElement>(doc, 'caption');
  const leader = required<HTMLElement>(doc, 'caption-leader');
  const name = required<HTMLElement>(doc, 'caption-name');
  const kind = required<HTMLElement>(doc, 'caption-kind');
  const tagline = required<HTMLElement>(doc, 'caption-tagline');
  const visit = required<HTMLAnchorElement>(doc, 'caption-visit');
  const soon = required<HTMLElement>(doc, 'caption-soon');
  const gh = required<HTMLAnchorElement>(doc, 'caption-gh');
  const more = required<HTMLButtonElement>(doc, 'caption-more');
  const tended = required<HTMLElement>(doc, 'caption-tended');
  const phone = (): boolean => window.matchMedia(PHONE_QUERY).matches;
  let current: number | null = null;

  const show = (projectIndex: number): void => {
    const c = captionFor(handle.overview.projects[projectIndex], now());
    name.textContent = c.name;
    const hue = handle.hues.get(c.id);
    if (hue === undefined) card.style.removeProperty('--tree');
    else card.style.setProperty('--tree', cssHex(hue));
    kind.textContent = c.vault ? `${c.kind} · seed vault` : c.kind;
    tagline.textContent = c.tagline;
    setLink(visit, c.url);
    soon.hidden = c.url !== null;
    setLink(gh, c.repo);
    more.dataset.open = c.id;
    tended.textContent = c.tended === 'germinating' ? 'germinating' : `last tended ${c.tended}`;
    if (!card.hidden) {
      card.classList.remove(FADE_CLASS);
      void card.offsetWidth;
      card.classList.add(FADE_CLASS);
    }
    card.hidden = false;
  };

  const onStation = ({ station }: StationDetail): void => {
    const projectIndex = projectIndexAt(handle.walk, station);
    if (projectIndex === current) return;
    current = projectIndex;
    if (current === null) {
      card.hidden = true;
      delete card.dataset.placed;
      leader.hidden = true;
      return;
    }
    show(current);
  };
  window.addEventListener('orchard:station', (e) => onStation((e as CustomEvent<StationDetail>).detail));
  onStation(handle.currentStation());

  handle.onBeforeRender(() => {
    if (current === null || card.hidden) {
      leader.hidden = true;
      return;
    }
    if (phone()) {
      card.dataset.placed = '';
      leader.hidden = true;
      return;
    }
    const anchor = handle.screenOf(current);
    if (!anchor.visible) {
      leader.hidden = true;
      return;
    }
    const rect = { w: card.offsetWidth, h: card.offsetHeight };
    const viewport = { w: window.innerWidth, h: window.innerHeight };
    const insets = { ...tagInsets(viewport.w), left: 16, right: 16 };
    const placement = placeCaption(anchor, rect, viewport, insets);
    card.style.transform = `translate(${Math.round(placement.x)}px, ${Math.round(placement.y)}px)`;
    card.dataset.placed = '';
    const line = leaderLine(anchor, placement, rect);
    leader.hidden = false;
    leader.style.width = `${Math.round(line.length)}px`;
    leader.style.transform = `translate(${Math.round(line.x)}px, ${Math.round(line.y)}px) rotate(${line.angle}rad)`;
  });
}

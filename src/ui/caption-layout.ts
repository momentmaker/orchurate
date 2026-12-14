import type { OverviewProject } from '../lib/types';
import type { SafeInsets } from '../orchard/tags';
import { lastTended } from '../orchard/timeline';

export interface CaptionContent {
  id: string;
  name: string;
  kind: string;
  tagline: string;
  url: string | null;
  repo: string | null;
  tended: string;
  vault: boolean;
}

export interface Placement {
  x: number;
  y: number;
  side: 'left' | 'right' | 'above' | 'below';
}

export interface Leader {
  x: number;
  y: number;
  length: number;
  angle: number;
}

export const CAPTION_GAP = 48;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function captionFor(p: OverviewProject, now: Date): CaptionContent {
  return {
    id: p.entry.id,
    name: p.entry.name,
    kind: p.entry.kind,
    tagline: p.entry.tagline,
    url: p.entry.url ?? null,
    repo: p.entry.repo ? `https://github.com/${p.entry.repo}` : null,
    tended: lastTended(p, now),
    vault: p.entry.zone === 'vault',
  };
}

export function placeCaption(
  anchor: { x: number; y: number; r: number },
  card: { w: number; h: number },
  viewport: { w: number; h: number },
  insets: SafeInsets,
): Placement {
  const rightX = anchor.x + anchor.r + CAPTION_GAP;
  const leftX = anchor.x - anchor.r - CAPTION_GAP - card.w;
  const rightRoom = viewport.w - insets.right - rightX;
  const leftRoom = anchor.x - anchor.r - CAPTION_GAP - insets.left;
  const clampX = (x: number): number => clamp(x, insets.left, viewport.w - insets.right - card.w);
  const clampY = (y: number): number => clamp(y, insets.top, viewport.h - insets.bottom - card.h);

  if (rightRoom >= card.w || leftRoom >= card.w) {
    const side: Placement['side'] = rightRoom >= card.w ? 'right' : 'left';
    return { x: clampX(side === 'right' ? rightX : leftX), y: clampY(anchor.y - card.h / 2), side };
  }

  const aboveRoom = anchor.y - anchor.r - CAPTION_GAP - insets.top;
  const belowRoom = viewport.h - insets.bottom - (anchor.y + anchor.r + CAPTION_GAP);
  if (Math.max(aboveRoom, belowRoom) >= card.h) {
    const above = aboveRoom >= belowRoom;
    return {
      x: clampX(anchor.x - card.w / 2),
      y: above ? anchor.y - anchor.r - CAPTION_GAP - card.h : anchor.y + anchor.r + CAPTION_GAP,
      side: above ? 'above' : 'below',
    };
  }

  const side: Placement['side'] = rightRoom >= leftRoom ? 'right' : 'left';
  return { x: clampX(side === 'right' ? rightX : leftX), y: clampY(anchor.y - card.h / 2), side };
}

export function leaderLine(anchor: { x: number; y: number; r: number }, placement: Placement, card: { w: number; h: number }): Leader {
  if (placement.side === 'above' || placement.side === 'below') {
    const startY = placement.side === 'above' ? anchor.y - anchor.r : anchor.y + anchor.r;
    const endY = placement.side === 'above' ? placement.y + card.h : placement.y;
    const endX = clamp(anchor.x, placement.x + 12, placement.x + card.w - 12);
    return { x: anchor.x, y: startY, length: Math.hypot(endX - anchor.x, endY - startY), angle: Math.atan2(endY - startY, endX - anchor.x) };
  }
  const startX = placement.side === 'right' ? anchor.x + anchor.r : anchor.x - anchor.r;
  const endX = placement.side === 'right' ? placement.x : placement.x + card.w;
  const endY = clamp(anchor.y, placement.y + 12, placement.y + card.h - 12);
  return { x: startX, y: anchor.y, length: Math.hypot(endX - startX, endY - anchor.y), angle: Math.atan2(endY - anchor.y, endX - startX) };
}

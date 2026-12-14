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
  side: 'left' | 'right';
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
  const fitsRight = rightX + card.w <= viewport.w - insets.right;
  const side: Placement['side'] = fitsRight || leftX < insets.left ? 'right' : 'left';
  return {
    x: clamp(side === 'right' ? rightX : leftX, insets.left, viewport.w - insets.right - card.w),
    y: clamp(anchor.y - card.h / 2, insets.top, viewport.h - insets.bottom - card.h),
    side,
  };
}

export function leaderLine(anchor: { x: number; y: number; r: number }, placement: Placement, card: { w: number; h: number }): Leader {
  const startX = placement.side === 'right' ? anchor.x + anchor.r : anchor.x - anchor.r;
  const endX = placement.side === 'right' ? placement.x : placement.x + card.w;
  const endY = clamp(anchor.y, placement.y + 12, placement.y + card.h - 12);
  return { x: startX, y: anchor.y, length: Math.hypot(endX - startX, endY - anchor.y), angle: Math.atan2(endY - anchor.y, endX - startX) };
}

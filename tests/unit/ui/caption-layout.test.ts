import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject } from '../../../src/lib/types';
import { CAPTION_GAP, captionFor, leaderLine, placeCaption } from '../../../src/ui/caption-layout';

const insets = { top: 64, right: 16, bottom: 80, left: 16 };
const card = { w: 300, h: 140 };
const viewport = { w: 1440, h: 900 };

describe('placeCaption', () => {
  it('sits right of the canopy when it fits', () => {
    // #when
    const p = placeCaption({ x: 700, y: 400, r: 60 }, card, viewport, insets);

    // #then
    expect(p).toEqual({ x: 700 + 60 + CAPTION_GAP, y: 330, side: 'right' });
  });

  it('flips left near the right edge', () => {
    // #when
    const p = placeCaption({ x: 1250, y: 400, r: 60 }, card, viewport, insets);

    // #then
    expect(p.side).toBe('left');
    expect(p.x).toBe(1250 - 60 - CAPTION_GAP - card.w);
  });

  it('picks the side with more room when the card fits on neither', () => {
    // #given
    const narrow = { w: 600, h: 400 };

    // #when
    const p = placeCaption({ x: 420, y: 450, r: 60 }, narrow, { w: 800, h: 900 }, insets);

    // #then
    expect(p.side).toBe('left');
  });

  it('goes above the canopy when neither side is clear and there is room above', () => {
    // #given
    const wide = { w: 500, h: 140 };

    // #when
    const p = placeCaption({ x: 400, y: 600, r: 100 }, wide, { w: 800, h: 900 }, insets);

    // #then
    expect(p.side).toBe('above');
    expect(p.y + wide.h).toBeLessThanOrEqual(600 - 100);
  });

  it('goes below the canopy when neither side is clear and there is no room above', () => {
    // #given
    const wide = { w: 500, h: 140 };

    // #when
    const p = placeCaption({ x: 400, y: 200, r: 100 }, wide, { w: 800, h: 900 }, insets);

    // #then
    expect(p.side).toBe('below');
    expect(p.y).toBeGreaterThanOrEqual(200 + 100);
  });

  it('stays inside the safe area vertically', () => {
    // #when
    const high = placeCaption({ x: 700, y: 10, r: 0 }, card, viewport, insets);
    const low = placeCaption({ x: 700, y: 890, r: 0 }, card, viewport, insets);

    // #then
    expect(high.y).toBe(64);
    expect(low.y).toBe(900 - 80 - 140);
  });
});

describe('leaderLine', () => {
  it('runs from the canopy edge to the near edge of the card', () => {
    // #given
    const anchor = { x: 700, y: 400, r: 60 };
    const placement = placeCaption(anchor, card, viewport, insets);

    // #when
    const line = leaderLine(anchor, placement, card);

    // #then
    expect(line.x).toBe(760);
    expect(line.y).toBe(400);
    expect(line.length).toBeCloseTo(CAPTION_GAP);
    expect(line.angle).toBeCloseTo(0);
  });
});

describe('leaderLine above the canopy', () => {
  it('runs from the top of the canopy to the bottom edge of the card', () => {
    // #given
    const anchor = { x: 400, y: 600, r: 100 };
    const wide = { w: 500, h: 140 };
    const placement = placeCaption(anchor, wide, { w: 800, h: 900 }, insets);

    // #when
    const line = leaderLine(anchor, placement, wide);

    // #then
    expect(line.x).toBe(400);
    expect(line.y).toBe(500);
    expect(line.angle).toBeLessThan(0);
  });
});

describe('captionFor', () => {
  it('carries the links, the vault flag and the tended phrase', () => {
    // #given
    const p: OverviewProject = {
      ...seedlingOverview({ id: 'kept', name: 'kept', tagline: 'A calm new tab.', kind: 'extension', zone: 'grove', links: [], url: 'https://kept.orchurate.com', repo: 'momentmaker/kept' }),
    };

    // #when
    const c = captionFor(p, new Date('2026-12-14T00:00:00Z'));

    // #then
    expect(c).toEqual({
      id: 'kept', name: 'kept', kind: 'extension', tagline: 'A calm new tab.', url: 'https://kept.orchurate.com',
      repo: 'https://github.com/momentmaker/kept', tended: 'germinating', vault: false,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { walkFrom } from '../../../src/orchard/walk';
import {
  followPending, nextTarget, PENDING_STALL_MS, walkStep, wheelMovesWalk, type PendingTarget,
} from '../../../src/orchard/walk-input';

const walk = walkFrom([2, 0, 1], 3);

describe('walkStep', () => {
  it('maps the arrow keys, Home and End to walk steps and ignores the rest', () => {
    // #when
    const steps = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'PageDown', 'a'].map(walkStep);

    // #then
    expect(steps).toEqual([1, 1, -1, -1, 'first', 'last', null, null]);
  });
});

describe('nextTarget', () => {
  const traveling = (station: number, gap: number, movedAt: number): PendingTarget => ({ station, gap, movedAt });

  it('steps from the current station when nothing is pending', () => {
    // #then
    expect(nextTarget(null, 2, 1, 0, walk)).toBe(3);
    expect(nextTarget(null, 2, -1, 0, walk)).toBe(1);
  });

  it('steps from the pending target while the scroll is still on its way', () => {
    // #given
    const pending = traveling(2, 0.6, 1000);

    // #then
    expect(nextTarget(pending, 1, 1, 1000 + PENDING_STALL_MS - 1, walk)).toBe(3);
  });

  it('keeps the pending target through a long travel that keeps moving', () => {
    // #given
    let pending: PendingTarget | null = traveling(4, 4, 0);

    // #when
    for (let now = 100; now <= 2500; now += 100) pending = pending && followPending(pending, 4 * (now / 3000), now);

    // #then
    expect(nextTarget(pending, 2, -1, 2600, walk)).toBe(3);
  });

  it('steps from the current station once the scroll has stalled', () => {
    // #given
    const pending = traveling(4, 2, 1000);

    // #then
    expect(nextTarget(pending, 2, 1, 1000 + PENDING_STALL_MS, walk)).toBe(3);
  });

  it('keeps the pending target while the scroll rests on it waiting for the camera', () => {
    // #given
    const landed = traveling(4, 0.003, 1000);

    // #then
    expect(nextTarget(landed, 2, -1, 1000 + PENDING_STALL_MS * 5, walk)).toBe(3);
  });

  it('jumps to the ends regardless of what is pending', () => {
    // #given
    const pending = traveling(2, 1, 0);

    // #then
    expect(nextTarget(pending, 1, 'first', 0, walk)).toBe(0);
    expect(nextTarget(pending, 1, 'last', 0, walk)).toBe(4);
  });

  it('never steps past the opening or the clearing', () => {
    // #then
    expect(nextTarget(null, 0, -1, 0, walk)).toBe(0);
    expect(nextTarget(traveling(4, 1, 0), 3, 1, 0, walk)).toBe(4);
  });
});

describe('followPending', () => {
  it('records progress as the scroll closes on the target', () => {
    // #when
    const next = followPending({ station: 3, gap: 2, movedAt: 0 }, 1.5, 120);

    // #then
    expect(next).toEqual({ station: 3, gap: 1.5, movedAt: 120 });
  });

  it('keeps the last progress time while the scroll holds still', () => {
    // #when
    const next = followPending({ station: 3, gap: 1, movedAt: 50 }, 2, 400);

    // #then
    expect(next).toEqual({ station: 3, gap: 1, movedAt: 50 });
  });

  it('drops the target once the scroll moves away from it', () => {
    // #when
    const next = followPending({ station: 3, gap: 1, movedAt: 0 }, 1.5, 100);

    // #then
    expect(next).toBeNull();
  });
});

describe('wheelMovesWalk', () => {
  const wheel = (deltaY: number, ctrlKey = false) => ({ deltaY, ctrlKey });

  it('moves the walk when it scrolls toward a station that exists', () => {
    // #then
    expect(wheelMovesWalk(wheel(100), 2, walk)).toBe(true);
    expect(wheelMovesWalk(wheel(-100), 2, walk)).toBe(true);
  });

  it('does not move the walk past either end, sideways or while zooming', () => {
    // #then
    expect(wheelMovesWalk(wheel(-100), 0, walk)).toBe(false);
    expect(wheelMovesWalk(wheel(100), 4, walk)).toBe(false);
    expect(wheelMovesWalk(wheel(0), 2, walk)).toBe(false);
    expect(wheelMovesWalk(wheel(100, true), 2, walk)).toBe(false);
  });
});

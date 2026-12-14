import { describe, expect, it } from 'vitest';
import {
  followPending, hashForStation, nearestStation, nextTarget, PENDING_STALL_MS, projectIndexAt, settledStation, STATION_HYSTERESIS,
  stationForLocation, stationKind, walkFrom, walkStep, wheelMovesWalk, type PendingTarget,
} from '../../../src/orchard/walk';

const ids = ['kept', 'ehlo', 'pancakemaker'];
const walk = walkFrom([2, 0, 1], 3);

describe('walkFrom', () => {
  it('numbers trees from 1 in walk order, between the opening and the clearing', () => {
    // #then
    expect(walk.stationCount).toBe(5);
    expect(walk.stationOf).toEqual([2, 3, 1]);
    expect(walk.projectAt).toEqual([null, 2, 0, 1, null]);
  });

  it('names each station kind', () => {
    // #then
    expect([0, 1, 3, 4].map((s) => stationKind(s, walk))).toEqual(['opening', 'tree', 'tree', 'clearing']);
  });

  it('rounds and clamps to the nearest station', () => {
    // #then
    expect(nearestStation(1.49, walk)).toBe(1);
    expect(nearestStation(1.5, walk)).toBe(2);
    expect(nearestStation(-3, walk)).toBe(0);
    expect(nearestStation(9, walk)).toBe(4);
  });

  it('falls back to the opening when the camera position is not a number', () => {
    // #then
    expect([Number.NaN, Infinity, -Infinity].map((t) => nearestStation(t, walk))).toEqual([0, 0, 0]);
  });

  it('walks straight from the opening to the clearing when there are no trees', () => {
    // #given
    const empty = walkFrom([], 0);

    // #then
    expect(empty).toEqual({ stationCount: 2, stationOf: [], projectAt: [null, null] });
    expect([0, 1].map((s) => stationKind(s, empty))).toEqual(['opening', 'clearing']);
    expect(nearestStation(0.7, empty)).toBe(1);
    expect(hashForStation(1, empty, [])).toBe('/#clearing');
  });
});

describe('settledStation', () => {
  it('holds the reported station while the camera oscillates around the midpoint', () => {
    // #given
    const wobble = [1.45, 1.55, 1.5, 1.42, 1.57, 1.5];

    // #when
    let station: number | null = 1;
    const reported = wobble.map((t) => (station = settledStation(t, station, walk)));

    // #then
    expect(reported).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it('moves on only once the camera crosses the midpoint by more than the band', () => {
    // #then
    expect(STATION_HYSTERESIS).toBe(0.08);
    expect(settledStation(1.57, 1, walk)).toBe(1);
    expect(settledStation(1.59, 1, walk)).toBe(2);
    expect(settledStation(1.43, 2, walk)).toBe(2);
    expect(settledStation(1.41, 2, walk)).toBe(1);
  });

  it('reports the nearest station on the first report and after a jump', () => {
    // #then
    expect(settledStation(1.5, null, walk)).toBe(2);
    expect(settledStation(3.9, 1, walk)).toBe(4);
  });
});

describe('station URLs', () => {
  it('writes the opening as /, a tree as /#id and the clearing as /#clearing', () => {
    // #then
    expect(hashForStation(0, walk, ids)).toBe('/');
    expect(hashForStation(2, walk, ids)).toBe('/#kept');
    expect(hashForStation(4, walk, ids)).toBe('/#clearing');
  });

  it('carries the query string into every station URL', () => {
    // #then
    expect([0, 2, 4].map((s) => hashForStation(s, walk, ids, '?utm_source=feed'))).toEqual([
      '/?utm_source=feed', '/?utm_source=feed#kept', '/?utm_source=feed#clearing',
    ]);
  });

  it('reads a tree hash, the clearing hash and a project page path', () => {
    // #then
    expect(stationForLocation('/', '#kept', walk, ids)).toBe(2);
    expect(stationForLocation('/', '#clearing', walk, ids)).toBe(4);
    expect(stationForLocation('/p/pancakemaker/', '', walk, ids)).toBe(1);
  });

  it('prefers the hash over the project page path', () => {
    // #then
    expect(stationForLocation('/p/pancakemaker/', '#ehlo', walk, ids)).toBe(3);
  });

  it('ignores unknown ids, junk and plain pages', () => {
    // #then
    expect(stationForLocation('/', '#nope', walk, ids)).toBeNull();
    expect(stationForLocation('/', '#%E0%A4%A', walk, ids)).toBeNull();
    expect(stationForLocation('/', '', walk, ids)).toBeNull();
    expect(stationForLocation('/p/nope/', '', walk, ids)).toBeNull();
  });
});

describe('projectIndexAt', () => {
  it('names the project at a tree station', () => {
    // #then
    expect(projectIndexAt(walk, 1)).toBe(2);
    expect(projectIndexAt(walk, 3)).toBe(1);
  });

  it('is null at the opening, the clearing and out of range', () => {
    // #then
    expect([0, 4, 9, -1].map((s) => projectIndexAt(walk, s))).toEqual([null, null, null, null]);
  });
});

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

import { describe, expect, it } from 'vitest';
import type { V3 } from '../../../src/orchard/camera';
import {
  frameDt, GLIDE_RATE, GLIDE_SPEED,   BOB_FULL_SPEED, bobOffset, CAP_RATE, MAX_T_SPEED, STEP_LENGTH, stepBob, stepCap, stepGaze, stepWalk, type BobState, type WalkState,
} from '../../../src/orchard/walk-motion';

const FRAME = 1 / 60;
const angle = (a: V3, b: V3): number => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));

describe('camera spring', () => {
  it('settles on a held target without overshooting it', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let peak = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      s = stepWalk(s, 1, FRAME);
      peak = Math.max(peak, s.t);
    }

    // #then
    expect(Math.abs(s.t - 1)).toBeLessThan(1e-3);
    expect(peak).toBeLessThanOrEqual(1 + 1e-6);
  });

  it('changes speed gently when the target steps like mouse-wheel notches', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let target = 0;
    let worst = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      if (f % 7 === 0 && f < 56) target += 0.25;
      const before = s.v;
      s = stepWalk(s, target, FRAME);
      worst = Math.max(worst, Math.abs(s.v - before));
    }

    // #then
    expect(worst).toBeLessThan(0.1);
  });

  it('never walks faster than the cap, however far the target', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let fastest = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      s = stepWalk(s, 8, FRAME);
      fastest = Math.max(fastest, Math.abs(s.v));
    }

    // #then
    expect(fastest).toBeLessThanOrEqual(MAX_T_SPEED);
  });

  it('a lifted cap lets a requested trip move faster than a stroll', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let fastest = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      s = stepWalk(s, 8, FRAME, 3);
      fastest = Math.max(fastest, Math.abs(s.v));
    }

    // #then
    expect(fastest).toBeGreaterThan(MAX_T_SPEED);
    expect(fastest).toBeLessThanOrEqual(3);
  });

  it('stays finite and does not overshoot through a long frame', () => {
    // #when
    const s = stepWalk({ t: 0, v: 0 }, 1, 0.1);

    // #then
    expect(Number.isFinite(s.t) && s.t <= 1).toBe(true);
  });
});

describe('speed cap', () => {
  const ease = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

  it('never moves more than its rate allows in a frame, and reaches the wanted cap', () => {
    // #given
    let cap = MAX_T_SPEED;
    let largest = 0;

    // #when
    for (let f = 0; f < 180; f++) {
      const next = stepCap(cap, 5, FRAME);
      largest = Math.max(largest, Math.abs(next - cap));
      cap = next;
    }

    // #then
    expect(largest).toBeLessThanOrEqual(CAP_RATE * FRAME + 1e-9);
    expect(cap).toBe(5);
  });

  it('lowers as gradually as it rises', () => {
    // #when
    const cap = stepCap(5, MAX_T_SPEED, FRAME);

    // #then
    expect(cap).toBeCloseTo(5 - CAP_RATE * FRAME);
  });

  it('brakes gently when a lifted trip is interrupted by the wheel', () => {
    // #given
    const durationS = (1.5 * 9) / 5;
    let s: WalkState = { t: 0, v: 0 };
    let cap = MAX_T_SPEED;
    let target = 0;
    let worst = 0;

    // #when
    for (let f = 0; f < 360; f++) {
      const time = f * FRAME;
      const lifted = time < 1.5;
      if (lifted) target = 9 * ease(time / durationS);
      cap = stepCap(cap, lifted ? 5 : MAX_T_SPEED, FRAME);
      const before = s.v;
      s = stepWalk(s, target, FRAME, cap);
      worst = Math.max(worst, Math.abs(s.v - before));
    }

    // #then
    expect(worst).toBeLessThan(0.1);
  });

  it('speeds up gently when rest drift lifts the cap behind a lagging camera', () => {
    // #given
    let s: WalkState = { t: 0, v: MAX_T_SPEED };
    let cap = MAX_T_SPEED;
    let worst = 0;

    // #when
    for (let f = 0; f < 360; f++) {
      cap = stepCap(cap, Math.abs(s.t - 4) < 0.05 ? MAX_T_SPEED : 7, FRAME);
      const before = s.v;
      s = stepWalk(s, 4, FRAME, cap);
      worst = Math.max(worst, Math.abs(s.v - before));
    }

    // #then
    expect(worst).toBeLessThan(0.1);
  });
});

describe('gaze spring', () => {
  it('turns toward a new direction steadily and settles there', () => {
    // #given
    let s = { dir: [0, 0, -1] as V3, v: [0, 0, 0] as V3 };
    const wanted: V3 = [1, 0, 0];
    const angles: number[] = [];

    // #when
    for (let f = 0; f < 180; f++) {
      s = stepGaze(s, wanted, FRAME);
      angles.push(angle(s.dir, wanted));
    }

    // #then
    expect(angles.at(-1)).toBeLessThan(0.01);
    expect(angles.every((a, i) => i === 0 || a <= angles[i - 1] + 1e-9)).toBe(true);
  });
});

describe('footstep bob', () => {
  const walk = (s: BobState, speed: number, frames: number, walking = true): BobState => {
    let next = s;
    for (let f = 0; f < frames; f++) next = stepBob(next, speed * FRAME, FRAME, walking);
    return next;
  };

  it('is still while standing', () => {
    // #when
    const s = walk({ phase: 0, amp: 0 }, 0, 60);

    // #then
    expect(bobOffset(s, 0.06)).toEqual({ y: 0, roll: 0 });
  });

  it('grows with walking speed', () => {
    // #when
    const brisk = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED, 60);
    const gentle = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED / 2, 60);

    // #then
    expect(brisk.amp).toBeGreaterThan(0.9);
    expect(gentle.amp).toBeGreaterThan(0.4);
    expect(gentle.amp).toBeLessThan(0.6);
  });

  it('fades out within half a second of stopping', () => {
    // #when
    const s = walk({ phase: 0, amp: 1 }, 0, 30);

    // #then
    expect(s.amp).toBeLessThan(0.06);
  });

  it('takes one bob per stride', () => {
    // #when
    const s = stepBob({ phase: 0, amp: 1 }, STEP_LENGTH, 1, true);

    // #then
    expect(s.phase).toBeCloseTo(2 * Math.PI);
  });

  it('does not bob off the stretches between trees', () => {
    // #when
    const s = walk({ phase: 0, amp: 0 }, BOB_FULL_SPEED, 60, false);

    // #then
    expect(s.amp).toBe(0);
  });
});

describe('frame time', () => {
  it('lets a slow device keep pace with real time, settling as soon as a fast one', () => {
    // #given
    const settle = (fps: number): number => {
      let s: WalkState = { t: 0, v: 0 };
      let elapsed = 0;
      while (Math.abs(s.t - 1) > 0.01 && elapsed < 30) {
        const dt = frameDt(1000 / fps);
        s = stepWalk(s, 1, dt);
        elapsed += 1 / fps;
      }
      return elapsed;
    };

    // #when
    const fast = settle(60);
    const slow = settle(4);

    // #then
    expect(slow).toBeLessThan(fast * 1.15);
  });

  it('caps a frame after a long pause so the walk does not leap', () => {
    // #then
    expect(frameDt(5000)).toBe(0.25);
  });
});

describe('glide', () => {
  it('keeps much closer to the scroll than a stroll', () => {
    // #given
    let glide: WalkState = { t: 0, v: 0 };
    let stroll: WalkState = { t: 0, v: 0 };

    // #when
    for (let f = 0; f < 60; f++) {
      glide = stepWalk(glide, 2, FRAME, GLIDE_SPEED, GLIDE_RATE);
      stroll = stepWalk(stroll, 2, FRAME);
    }

    // #then
    expect(glide.t).toBeGreaterThan(stroll.t * 1.5);
  });

  it('still changes speed gently under mouse-wheel notches', () => {
    // #given
    let s: WalkState = { t: 0, v: 0 };
    let target = 0;
    let worst = 0;

    // #when
    for (let f = 0; f < 600; f++) {
      if (f % 7 === 0 && f < 56) target += 0.25;
      const before = s.v;
      s = stepWalk(s, target, FRAME, GLIDE_SPEED, GLIDE_RATE);
      worst = Math.max(worst, Math.abs(s.v - before));
    }

    // #then
    expect(worst).toBeLessThan(0.15);
  });
});

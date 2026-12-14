import { describe, expect, it } from 'vitest';
import { createVoicePlayer, VOICE_GAIN } from '../../../src/sound/voices';
import type { Voice } from '../../../src/sound/voice';
import { createFakeAudio, createFakeTimers } from './fake-audio';

const TICK_MS = 50;
const voice: Voice = {
  id: 'kept',
  root: 0,
  degrees: [0, 2],
  steps: 4,
  pulses: 4,
  rotation: 0,
  register: 0,
  timbre: { wave: 'sine', fmRatio: 1, fmDepth: 0, cutoff: 2000, q: 1, attack: 0.01, decay: 0.2 },
  stepSeconds: 0.1,
};

function setup() {
  const audio = createFakeAudio();
  const timers = createFakeTimers();
  const win = { setInterval: timers.setInterval, clearInterval: timers.clearInterval } as unknown as Window;
  const player = createVoicePlayer(audio as unknown as AudioContext, audio.destination as AudioNode, [voice], win);
  const tick = (): void => timers.run(TICK_MS);
  return { audio, timers, player, tick };
}

describe('createVoicePlayer scheduling', () => {
  it('schedules nothing for a voice that is not in the mix', () => {
    // #given
    const { audio, tick } = setup();

    // #when
    tick();

    // #then
    expect(audio.starts).toEqual([]);
  });

  it('schedules the notes inside the lookahead for a voice in the mix', () => {
    // #given
    const { audio, player, tick } = setup();
    player.setMix([{ index: 0, level: 1, pan: 0 }]);

    // #when
    tick();

    // #then
    expect(audio.starts.map((t) => Math.round(t * 10) / 10)).toEqual([0, 0.1]);
  });

  it('skips notes more than 0.25 s in the past after a long stall instead of bursting', () => {
    // #given
    const { audio, player, tick } = setup();
    player.setMix([{ index: 0, level: 1, pan: 0 }]);
    tick();
    audio.starts.length = 0;

    // #when
    audio.currentTime = 30;
    tick();

    // #then
    expect(audio.starts.length).toBeGreaterThan(0);
    expect(Math.min(...audio.starts)).toBeGreaterThanOrEqual(30 - 0.25);
  });
});

describe('createVoicePlayer fade tail', () => {
  it('keeps scheduling while a dropped voice fades and stops once the fade is done', () => {
    // #given
    const { audio, player, tick } = setup();
    player.setMix([{ index: 0, level: 1, pan: 0 }]);
    tick();
    audio.currentTime = 1;
    player.setMix([]);
    audio.starts.length = 0;

    // #when
    audio.currentTime = 1.5;
    tick();
    const during = audio.starts.length;
    audio.currentTime = 10;
    tick();
    audio.starts.length = 0;
    audio.currentTime = 10.1;
    tick();

    // #then
    expect(during).toBeGreaterThan(0);
    expect(audio.starts).toEqual([]);
  });
});

describe('createVoicePlayer sprout', () => {
  it('restores the level the mix holds when the sprout ends, not the level it had at the start', () => {
    // #given
    const { audio, player, tick } = setup();
    player.sprout(0);

    // #when
    audio.currentTime = 0.1;
    player.setMix([{ index: 0, level: 0.5, pan: 0 }]);
    audio.currentTime = 10;
    tick();

    // #then
    const targets = audio.gains[0].targets;
    expect(targets[targets.length - 1].value).toBeCloseTo(0.5 * VOICE_GAIN, 10);
  });
});

describe('createVoicePlayer stop', () => {
  it('clears its tick through the injected window', () => {
    // #given
    const { timers, player } = setup();
    expect(timers.active(TICK_MS)).toBe(1);

    // #when
    player.stop();

    // #then
    expect(timers.active(TICK_MS)).toBe(0);
  });
});

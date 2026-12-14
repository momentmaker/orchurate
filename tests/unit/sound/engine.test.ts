import { describe, expect, it } from 'vitest';
import { createSoundEngine } from '../../../src/sound/engine';
import { createFakeAudio, createFakeTimers, type FakeAudio } from './fake-audio';

const MIX_MS = 250;

interface Harness {
  audio: FakeAudio[];
  hidden: (value: boolean) => void;
  engine: ReturnType<typeof createSoundEngine>;
  timers: ReturnType<typeof createFakeTimers>;
  mixEvents: () => number;
}

function harness(): Harness {
  const audio: FakeAudio[] = [];
  const timers = createFakeTimers();
  const listeners = new Map<string, EventListener[]>();
  const docListeners = new Map<string, EventListener[]>();
  const doc = {
    hidden: false,
    addEventListener: (name: string, fn: EventListener) => docListeners.set(name, [...(docListeners.get(name) ?? []), fn]),
    removeEventListener: (name: string, fn: EventListener) => docListeners.set(name, (docListeners.get(name) ?? []).filter((f) => f !== fn)),
  };
  let published = 0;
  const win = {
    scrollY: 0,
    performance: { now: () => 0 },
    AudioContext: class {
      constructor() {
        const fake = createFakeAudio();
        audio.push(fake);
        return fake as unknown as AudioContext;
      }
    },
    document: doc,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval,
    addEventListener: (name: string, fn: EventListener) => listeners.set(name, [...(listeners.get(name) ?? []), fn]),
    removeEventListener: (name: string, fn: EventListener) => listeners.set(name, (listeners.get(name) ?? []).filter((f) => f !== fn)),
    dispatchEvent: (e: Event) => {
      if (e.type === 'orchard:voices') published += 1;
      (listeners.get(e.type) ?? []).forEach((fn) => fn(e));
      return true;
    },
  } as unknown as Window;
  const engine = createSoundEngine(win, { projects: [], mix: () => [] });
  return {
    audio,
    engine,
    timers,
    mixEvents: () => {
      const before = published;
      timers.run(MIX_MS);
      return published - before;
    },
    hidden: (value) => {
      doc.hidden = value;
      (docListeners.get('visibilitychange') ?? []).forEach((fn) => fn(new Event('visibilitychange')));
    },
  };
}

describe('sound engine voice-mix polling', () => {
  it('creates no audio context and no poll until sound is turned on', () => {
    // #given
    const h = harness();

    // #then
    expect(h.audio).toHaveLength(0);
    expect(h.mixEvents()).toBe(0);
  });

  it('polls while sound is on and the tab is visible', async () => {
    // #given
    const h = harness();

    // #when
    await h.engine.start();

    // #then
    expect(h.audio).toHaveLength(1);
    expect(h.mixEvents()).toBe(1);
  });

  it('stops polling when sound is turned off', async () => {
    // #given
    const h = harness();
    await h.engine.start();

    // #when
    h.engine.stop();

    // #then
    expect(h.mixEvents()).toBe(0);
  });

  it('stops polling while the tab is hidden and resumes when it is visible again', async () => {
    // #given
    const h = harness();
    await h.engine.start();

    // #when
    h.hidden(true);
    const whileHidden = h.mixEvents();
    h.hidden(false);

    // #then
    expect(whileHidden).toBe(0);
    expect(h.mixEvents()).toBe(1);
  });

  it('does not poll when sound is turned on while the tab is hidden, then polls once it is visible', async () => {
    // #given
    const h = harness();
    h.hidden(true);

    // #when
    await h.engine.start();
    const whileHidden = h.mixEvents();
    h.hidden(false);

    // #then
    expect(whileHidden).toBe(0);
    expect(h.mixEvents()).toBe(1);
  });

  it('resumes polling when sound is turned back on after being off', async () => {
    // #given
    const h = harness();
    await h.engine.start();
    h.engine.stop();

    // #when
    await h.engine.start();

    // #then
    expect(h.mixEvents()).toBe(1);
  });
});

describe('sound engine ambient bed', () => {
  it('starts no constant drone under the voices when sound is turned on', async () => {
    // #given
    const h = harness();

    // #when
    await h.engine.start();

    // #then
    expect(h.audio[0].starts).toHaveLength(0);
  });

  it('plays no looping wind that follows scrolling when sound is turned on', async () => {
    // #given
    const h = harness();

    // #when
    await h.engine.start();

    // #then
    expect(h.audio[0].sources.filter((s) => s.loop)).toHaveLength(0);
  });
});

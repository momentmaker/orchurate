import { describe, expect, it } from 'vitest';
import { initSoundToggle, SOUND_KEY, storedSoundOn } from '../../../src/ui/sound-toggle';

const storage = (value: string | null) => ({ getItem: (k: string) => (k === SOUND_KEY ? value : null) }) as unknown as Storage;

describe('storedSoundOn', () => {
  it('is on only when the visitor turned it on', () => {
    expect(storedSoundOn(storage('on'))).toBe(true);
    expect(storedSoundOn(storage('off'))).toBe(false);
    expect(storedSoundOn(storage(null))).toBe(false);
  });

  it('is off when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(storedSoundOn(blocked)).toBe(false);
  });
});

describe('initSoundToggle resume', () => {
  const setup = () => {
    const target = new EventTarget();
    const button = Object.assign(new EventTarget(), { setAttribute: () => {}, textContent: '' });
    const doc = Object.assign(target, { getElementById: () => button }) as unknown as Document;
    const starts: number[] = [];
    const engine = { start: async () => { starts.push(1); }, stop: () => {}, isRunning: () => starts.length > 0 };
    const win = { localStorage: storage('on') } as unknown as Window;
    initSoundToggle(engine, doc, win);
    return { doc, starts };
  };

  it('does not start on a pointerdown alone', () => {
    // #given
    const { doc, starts } = setup();

    // #when
    (doc as unknown as EventTarget).dispatchEvent(new Event('pointerdown'));

    // #then
    expect(starts).toHaveLength(0);
  });

  it('starts on a click', () => {
    // #given
    const { doc, starts } = setup();

    // #when
    (doc as unknown as EventTarget).dispatchEvent(new Event('click'));

    // #then
    expect(starts).toHaveLength(1);
  });
});

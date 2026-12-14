import { describe, expect, it } from 'vitest';
import { initSoundToggle, SOUND_KEY, storedSoundOn } from '../../../src/ui/sound-toggle';

const storage = (value: string | null) => ({ getItem: (k: string) => (k === SOUND_KEY ? value : null) }) as unknown as Storage;

describe('storedSoundOn', () => {
  it('is on only when the visitor turned it on', () => {
    // #then
    expect(storedSoundOn(storage('on'))).toBe(true);
    expect(storedSoundOn(storage('off'))).toBe(false);
    expect(storedSoundOn(storage(null))).toBe(false);
  });

  it('is off when storage is blocked', () => {
    // #when
    const blocked = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;

    // #then
    expect(storedSoundOn(blocked)).toBe(false);
  });
});

describe('initSoundToggle resume', () => {
  const setup = () => {
    const target = new EventTarget();
    const button: EventTarget & { contains(node: unknown): boolean } = Object.assign(new EventTarget(), { setAttribute: () => {}, textContent: '', contains: (node: unknown) => node === button });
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

describe('the stored-on resume', () => {
  it('ignores the click that turns sound off', () => {
    // #given
    const listeners = new Map<string, Array<(e: Event) => void>>();
    const button = Object.assign(new EventTarget(), {
      setAttribute: () => {},
      textContent: '',
      contains: (node: unknown) => node === button,
    });
    const doc = {
      getElementById: () => button,
      addEventListener: (name: string, fn: (e: Event) => void) => listeners.set(name, [...(listeners.get(name) ?? []), fn]),
      removeEventListener: () => {},
    } as unknown as Document;
    const storage = { getItem: () => 'on', setItem: () => {} };
    const win = { localStorage: storage } as unknown as Window;
    let starts = 0;
    initSoundToggle({ start: async () => { starts += 1; }, stop: () => {}, isRunning: () => false }, doc, win);

    // #when
    for (const fn of listeners.get('click') ?? []) fn({ target: button } as unknown as Event);

    // #then
    expect(starts).toBe(0);
  });
});

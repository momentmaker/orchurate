import { describe, expect, it } from 'vitest';
import { SOUND_KEY, storedSoundOn } from '../../../src/ui/sound-toggle';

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

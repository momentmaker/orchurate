import { describe, expect, it } from 'vitest';
import { fruitFor, hasSap, newestWithin } from '../../../src/profile/fruit';

const DAY = 86_400;
const now = new Date('2026-07-15T06:17:00Z');
const t0 = now.getTime() / 1000;
const commit = (daysAgo: number, m = 'msg') => ({ t: t0 - daysAgo * DAY, m, a: 1, d: 0, f: [] });

describe('fruit', () => {
  it('picks the newest commit inside the window, ignoring the future', () => {
    // #then
    expect(newestWithin([commit(3, 'old'), commit(1, 'new'), commit(-1, 'future')], now, 30)?.m).toBe('new');
  });

  it('excludes a commit exactly at the window edge', () => {
    // #then
    expect(newestWithin([commit(30)], now, 30)).toBeNull();
    expect(newestWithin([commit(29.99)], now, 30)).not.toBeNull();
  });

  it('cuts the fruit message at 60 characters', () => {
    // #then
    expect(Array.from(fruitFor([commit(1, 'x'.repeat(90))], now)!.message)).toHaveLength(60);
  });

  it('bears no fruit after 30 quiet days', () => {
    // #then
    expect(fruitFor([commit(31)], now)).toBeNull();
  });

  it('runs sap only for a commit within 14 days', () => {
    // #then
    expect(hasSap([commit(13)], now)).toBe(true);
    expect(hasSap([commit(15)], now)).toBe(false);
  });
});

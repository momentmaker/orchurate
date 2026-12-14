import { describe, expect, it } from 'vitest';
import {
  birdsPerMinute, createLeafLimiter, cricketsOn, degreeForPath, noteFrequency, rustleFrequency, sapDegree, sapGain,
} from '../../../src/sound/score';

describe('notes', () => {
  it('walks the C-major pentatonic up through octaves', () => {
    // #then
    expect(noteFrequency(0)).toBeCloseTo(261.63);
    expect(noteFrequency(4)).toBeCloseTo(440);
    expect(noteFrequency(5)).toBeCloseTo(523.26);
    expect(noteFrequency(7)).toBeCloseTo(659.26);
  });

  it('gives each language its own degree and hashes the rest', () => {
    // #then
    expect(degreeForPath('src/a.ts')).toBe(0);
    expect(degreeForPath('main.rs')).toBe(2);
    expect(degreeForPath('style.css')).toBe(6);
    const other = degreeForPath('notes.xyz');
    expect(other).toBe(degreeForPath('more/notes.xyz'));
    expect(other).toBeGreaterThanOrEqual(0);
    expect(other).toBeLessThan(10);
  });

  it('plays the most common degree among touched files', () => {
    // #then
    expect(sapDegree(['a.rs', 'b.rs', 'c.ts'], null)).toBe(2);
    expect(sapDegree(['a.rs', 'c.ts'], null)).toBe(0);
  });

  it('falls back to the project language, then to the root note', () => {
    // #then
    expect(sapDegree([], 'Python')).toBe(3);
    expect(sapDegree([], null)).toBe(0);
    expect(sapDegree([], 'Elixir')).toBe(0);
  });

  it('plays bigger commits louder within bounds', () => {
    // #then
    expect(sapGain(0)).toBeCloseTo(0.15);
    expect(sapGain(1)).toBeCloseTo(0.5);
    expect(sapGain(9)).toBeCloseTo(0.5);
  });
});

describe('ambience', () => {
  it('sings at dawn, rarely at dusk, never at night', () => {
    // #then
    expect([birdsPerMinute('dawn'), birdsPerMinute('day'), birdsPerMinute('dusk'), birdsPerMinute('night')]).toEqual([12, 4, 1, 0]);
  });

  it('plays insects only on summer and autumn nights', () => {
    // #then
    expect(cricketsOn('night', 'summer')).toBe(true);
    expect(cricketsOn('night', 'autumn')).toBe(true);
    expect(cricketsOn('night', 'winter')).toBe(false);
    expect(cricketsOn('dusk', 'summer')).toBe(false);
  });

  it('gives each tree a stable rustle pitch', () => {
    // #then
    expect(rustleFrequency('kept')).toBe(rustleFrequency('kept'));
    expect(rustleFrequency('kept')).toBeGreaterThanOrEqual(300);
    expect(rustleFrequency('kept')).toBeLessThan(1200);
  });

  it('allows at most six leaf ticks per second', () => {
    // #given
    const limiter = createLeafLimiter();

    // #when
    const allowed = Array.from({ length: 10 }, (_, i) => limiter.allow(i * 50)).filter(Boolean).length;

    // #then
    expect(allowed).toBe(6);
    expect(limiter.allow(1001)).toBe(true);
  });
});

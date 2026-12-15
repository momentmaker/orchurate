import { describe, expect, it } from 'vitest';
import { birthdayText, tendedLine } from '../../../src/ui/birthdays';

describe('birthday text', () => {
  it('reads turns N today', () => {
    // #then
    expect(birthdayText(2)).toBe('turns 2 today');
  });

  it('goes ahead of last tended on a birthday', () => {
    // #then
    expect(tendedLine(1, 'last tended today')).toBe('turns 1 today · last tended today');
  });

  it('leaves last tended alone on other days', () => {
    // #then
    expect(tendedLine(null, 'last tended today')).toBe('last tended today');
  });
});

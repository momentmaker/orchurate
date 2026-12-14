import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/global.css', 'utf8');
const variable = (name: string): string => {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!match) throw new Error(`--${name} not found in global.css`);
  return match[1];
};
const channel = (hex: string, i: number): number => {
  const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const PANEL_OVER_BACKGROUND = '#060d17';

describe('chrome text contrast', () => {
  for (const name of ['ink', 'dim', 'cyan', 'amber']) {
    it(`--${name} meets WCAG AA on the panel`, () => {
      // #when
      const ratio = contrast(variable(name), PANEL_OVER_BACKGROUND);

      // #then
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  }
});

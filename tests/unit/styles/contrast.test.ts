import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKY } from '../../../src/orchard/seasons';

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
const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const panelOver = (backdrop: string): string => {
  const match = /--panel:\s*rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(css);
  if (!match) throw new Error('--panel not found in global.css');
  const [r, g, b] = [1, 2, 3].map((i) => Number(match[i]));
  const alpha = Number(match[4]);
  const mixed = [r, g, b].map((v, i) => Math.round(v * alpha + parseInt(backdrop.slice(1 + i * 2, 3 + i * 2), 16) * (1 - alpha)));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const skyColors = Object.values(SKY).flatMap((sky) => [hex(sky.top), hex(sky.bottom)]);
const luminanceOrder = [...skyColors].sort((x, y) => luminance(x) - luminance(y));
const darkestSky = luminanceOrder[0];
const lightestSky = luminanceOrder[luminanceOrder.length - 1];
const TEXT_COLORS = ['ink', 'dim', 'cyan', 'amber'];

describe('chrome text contrast on the panel', () => {
  for (const backdrop of [variable('bg'), darkestSky, lightestSky]) {
    for (const name of TEXT_COLORS) {
      it(`--${name} meets WCAG AA on the --panel color over ${backdrop}`, () => {
        // #when
        const ratio = contrast(variable(name), panelOver(backdrop));

        // #then
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe('text drawn straight on the canvas', () => {
  for (const [label, backdrop] of [['darkest', darkestSky], ['lightest', lightestSky]]) {
    for (const name of TEXT_COLORS) {
      it(`--${name} meets WCAG AA on the ${label} sky ${backdrop}`, () => {
        // #when
        const ratio = contrast(variable(name), backdrop);

        // #then
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

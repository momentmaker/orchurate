import { describe, expect, it } from 'vitest';
import { cut, dateKey, escapeXml, hex, phaseFor, round, SOURCE_NOTE, svgDocument } from '../../../src/profile/svg';
import { xmlProblems } from '../../helpers/xml';

const doc = (): string =>
  svgDocument({ width: 10, height: 20, title: 'a & <b>', css: '.x{fill:red}', body: '<rect width="1" height="1"/>' });

describe('svg helpers', () => {
  it('escapes the five XML characters', () => {
    // #then
    expect(escapeXml(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });

  it('drops characters XML does not allow', () => {
    // #then
    expect(escapeXml('a\u001bb\u0007c\u0000\uffff\td')).toBe('abc\td');
  });

  it('formats colors as six-digit hex', () => {
    // #then
    expect(hex(0x00ff0a)).toBe('#00ff0a');
  });

  it('rounds to one decimal without negative zero', () => {
    // #then
    expect(round(12.345)).toBe('12.3');
    expect(round(-0.01)).toBe('0');
  });

  it('cuts by characters, ending in an ellipsis within the limit', () => {
    // #then
    expect(cut('short', 10)).toBe('short');
    expect(cut('🌱abcdefgh', 5)).toBe('🌱abc…');
    expect(Array.from(cut('x'.repeat(80), 60))).toHaveLength(60);
  });

  it('keys by UTC date and maps modes to sky phases', () => {
    // #then
    expect(dateKey(new Date('2026-07-15T23:30:00Z'))).toBe('2026-07-15');
    expect(phaseFor('day')).toBe('day');
    expect(phaseFor('night')).toBe('night');
  });
});

describe('svgDocument', () => {
  it('starts with the source note', () => {
    // #then
    expect(doc().startsWith(SOURCE_NOTE)).toBe(true);
  });

  it('draws text in the system monospace fonts, embedding none, and stops all motion under reduced motion', () => {
    // #then
    expect(doc()).not.toContain('@font-face');
    expect(doc()).toContain('text{font-family:ui-monospace,');
    expect(doc()).toContain('@media (prefers-reduced-motion:reduce){*{animation:none!important}}');
  });

  it('escapes the title and is well-formed', () => {
    // #then
    expect(doc()).toContain('<title>a &amp; &lt;b&gt;</title>');
    expect(xmlProblems(doc())).toEqual([]);
  });
});

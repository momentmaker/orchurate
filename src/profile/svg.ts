import type { SkyPhase } from '../orchard/seasons';

export type Mode = 'day' | 'night';
export const MODES: Mode[] = ['day', 'night'];

export const SOURCE_NOTE =
  "<!-- know within, do without · this orchard grows from the code of momentmaker's projects · walk it at https://orchurate.com -->";

const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,"DejaVu Sans Mono",monospace';

export interface SvgParts {
  width: number;
  height: number;
  title: string;
  css: string;
  body: string;
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export function xmlSafe(s: string): boolean {
  return s.replace(XML_INVALID, '') === s;
}

export function escapeXml(s: string): string {
  return s.replace(XML_INVALID, '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function hex(c: number): string {
  return `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function round(n: number): string {
  const r = Math.round(n * 10) / 10;
  return (r === 0 ? 0 : r).toString();
}

export function cut(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join('')}…`;
}

export function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function phaseFor(mode: Mode): SkyPhase {
  return mode === 'day' ? 'day' : 'night';
}

export function svgDocument(p: SvgParts): string {
  const style =
    `text{font-family:${MONO}}` +
    p.css +
    '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  return [
    SOURCE_NOTE,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${p.width}" height="${p.height}" viewBox="0 0 ${p.width} ${p.height}" role="img">`,
    `<title>${escapeXml(p.title)}</title>`,
    `<style>${style}</style>`,
    p.body,
    '</svg>',
  ].join('\n');
}

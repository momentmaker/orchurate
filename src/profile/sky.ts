import { moonIllumination, moonPhase } from '../orchard/atmosphere';
import { mixColor, PALETTE, SEASON_STYLE, SKY, type Season } from '../orchard/seasons';
import { BIRTHDAY_GOLD } from '../orchard/tree-traits';
import { WEATHER_STYLES, type WeatherKind } from '../orchard/weather';
import { escapeXml, hex, phaseFor, round, type Mode } from './svg';

export const WEATHER_PARTICLES = 40;
const MOON_DARK = '#0d1a33';
const MOON_LIT = '#eaf2ff';

export const WEATHER_CSS =
  '.wf{animation:fall linear infinite}@keyframes fall{0%{transform:translate(0,0);opacity:0}15%,85%{opacity:1}100%{transform:translate(var(--dx),var(--dy));opacity:0}}' +
  '.wd{animation:drift ease-in-out infinite alternate}@keyframes drift{to{transform:translate(var(--dx),var(--dy))}}' +
  '.wb{animation:blink ease-in-out infinite alternate}@keyframes blink{from{opacity:.15}to{opacity:1}}';

export function skyDefs(mode: Mode): string {
  const sky = SKY[phaseFor(mode)];
  return `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(sky.top)}"/><stop offset="1" stop-color="${hex(sky.bottom)}"/></linearGradient></defs>`;
}

export function skyRect(width: number, height: number): string {
  return `<rect width="${width}" height="${height}" rx="12" fill="url(#sky)"/>`;
}

export function treeTint(base: number, season: Season, birthday = false): number {
  const s = SEASON_STYLE[season];
  const tinted = mixColor(base, s.tint, s.mix);
  return birthday ? mixColor(tinted, PALETTE.gold, BIRTHDAY_GOLD) : tinted;
}

export function moonPath(phase: number, cx: number, cy: number, r: number): string {
  const lit = moonIllumination(phase);
  if (lit < 0.01) return '';
  const waxing = phase < 0.5;
  const rx = r * Math.abs(1 - 2 * lit);
  const litSweep = waxing ? 1 : 0;
  const termSweep = (lit < 0.5) === waxing ? 0 : 1;
  const top = `${round(cx)} ${round(cy - r)}`;
  const bottom = `${round(cx)} ${round(cy + r)}`;
  return `M${top}A${round(r)} ${round(r)} 0 0 ${litSweep} ${bottom}A${round(rx)} ${round(r)} 0 0 ${termSweep} ${top}Z`;
}

export function moonSvg(date: Date, cx: number, cy: number, r: number): string {
  const d = moonPath(moonPhase(date), cx, cy, r);
  const lit = d ? `<path d="${d}" fill="${MOON_LIT}" opacity="0.9"/>` : '';
  return `<g class="moon"><circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${MOON_DARK}"/>${lit}</g>`;
}

export function weatherSvg(kind: WeatherKind, rng: () => number, width: number, groundY: number, count = WEATHER_PARTICLES): string {
  const style = WEATHER_STYLES[kind];
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const glyph = style.glyphs[Math.floor(rng() * style.glyphs.length)];
    const color = hex(mixColor(style.far, style.near, rng()));
    const x = rng() * width;
    const dur = 9 + rng() * 9;
    const delay = -rng() * dur;
    const dx = (rng() - 0.5) * 80 * style.sway;
    let cls: string;
    let y: number;
    let dy: number;
    if (style.blink) {
      cls = 'wb';
      y = groundY * (0.45 + rng() * 0.5);
      dy = 0;
    } else if (style.fall >= 0.3) {
      cls = 'wf';
      y = rng() * groundY * 0.8;
      dy = groundY - y;
    } else {
      cls = 'wd';
      y = rng() * groundY * 0.9;
      dy = (rng() - 0.5) * 30;
    }
    parts.push(
      `<text class="${cls}" x="${round(x)}" y="${round(y)}" fill="${color}" style="--dx:${round(dx)}px;--dy:${round(dy)}px;animation-duration:${round(dur)}s;animation-delay:${round(delay)}s">${escapeXml(glyph)}</text>`,
    );
  }
  return `<g font-size="12">${parts.join('')}</g>`;
}

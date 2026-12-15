import { afterEach, describe, expect, it, vi } from 'vitest';
import { clampToSafe, createTags, tagInsets } from '../../../src/orchard/tags';
import { fixtureProject } from '../../helpers/profile-fixture';

describe('tag safe area', () => {
  it('keeps the wordmark row and the dock clear on a laptop', () => {
    // #when
    const insets = tagInsets(1440);

    // #then
    expect(insets.top).toBeGreaterThanOrEqual(56);
    expect(insets.bottom).toBeGreaterThanOrEqual(72);
  });

  it('keeps the caption and dock clear on a phone', () => {
    // #then
    expect(tagInsets(390).bottom).toBeGreaterThanOrEqual(190);
  });

  it('clamps an anchor that falls under the header or past the edges', () => {
    // #given
    const insets = { top: 60, right: 80, bottom: 80, left: 80 };

    // #when
    const p = clampToSafe(10, 20, 1000, 800, insets);
    const q = clampToSafe(990, 790, 1000, 800, insets);

    // #then
    expect(p).toEqual({ x: 80, y: 60 });
    expect(q).toEqual({ x: 920, y: 720 });
  });
});

function fakeElement(): HTMLElement {
  const props = new Map<string, string>();
  return {
    dataset: {},
    style: { setProperty: (k: string, v: string) => props.set(k, v), getPropertyValue: (k: string) => props.get(k) ?? '' },
  } as unknown as HTMLElement;
}

describe('tags', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gives each tag its tree color as --tree', () => {
    // #given
    vi.stubGlobal('HTMLAnchorElement', class {});
    vi.stubGlobal('document', { createElement: () => fakeElement() });
    const host = { appendChild: () => undefined } as unknown as HTMLElement;

    // #when
    const [tag] = createTags(host, [fixtureProject('kept')], new Map([['kept', 0x937aff]]));

    // #then
    expect(tag.style.getPropertyValue('--tree')).toBe('#937aff');
  });
});

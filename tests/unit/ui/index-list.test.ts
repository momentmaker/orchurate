import { describe, expect, it } from 'vitest';
import { initIndexList } from '../../../src/ui/index-list';

type Listener = (e: unknown) => void;

function setup(phone: boolean) {
  const listeners = new Map<string, Listener[]>();
  const on = (name: string, fn: Listener): void => void listeners.set(name, [...(listeners.get(name) ?? []), fn]);
  const attrs = new Map<string, string>();
  const toggle = { setAttribute: (k: string, v: string) => attrs.set(`toggle:${k}`, v), addEventListener: (): void => undefined };
  const dockButton = { setAttribute: (k: string, v: string) => attrs.set(`dock:${k}`, v), addEventListener: on, contains: () => false };
  const nav = {
    dataset: {} as Record<string, string>,
    toggleAttribute: (k: string, force: boolean) => attrs.set(`nav:${k}`, String(force)),
    querySelector: () => toggle,
    querySelectorAll: () => [],
    addEventListener: on,
    contains: () => false,
  };
  const docListeners = new Map<string, Listener[]>();
  const body = { dataset: { walk: 'tree' } };
  const doc = {
    body,
    getElementById: (id: string) => (id === 'project-list' ? nav : id === 'dock-projects' ? dockButton : null),
    addEventListener: (name: string, fn: Listener) => void docListeners.set(name, [...(docListeners.get(name) ?? []), fn]),
  };
  const win = { matchMedia: () => ({ matches: phone }), addEventListener: on };
  initIndexList(doc as unknown as Document, win as unknown as Window);
  const fire = (map: Map<string, Listener[]>, name: string, e: unknown = {}) => (map.get(name) ?? []).forEach((fn) => fn(e));
  return {
    nav,
    attrs,
    clickDock: () => fire(listeners, 'click'),
    escape: () => fire(docListeners, 'keydown', { key: 'Escape' }),
    clickElsewhere: () => fire(docListeners, 'click', { target: {} }),
  };
}

describe('initIndexList sheet', () => {
  it('opens the sheet from the dock button', () => {
    // #given
    const h = setup(true);

    // #when
    h.clickDock();

    // #then
    expect(h.nav.dataset.sheet).toBe('open');
    expect(h.attrs.get('dock:aria-expanded')).toBe('true');
  });

  it('closes the sheet when the dock button is pressed again', () => {
    // #given
    const h = setup(true);
    h.clickDock();

    // #when
    h.clickDock();

    // #then
    expect(h.nav.dataset.sheet).toBeUndefined();
    expect(h.attrs.get('dock:aria-expanded')).toBe('false');
  });

  it('closes the sheet on Escape', () => {
    // #given
    const h = setup(true);
    h.clickDock();

    // #when
    h.escape();

    // #then
    expect(h.nav.dataset.sheet).toBeUndefined();
  });

  it('closes the sheet when the visitor taps elsewhere', () => {
    // #given
    const h = setup(true);
    h.clickDock();

    // #when
    h.clickElsewhere();

    // #then
    expect(h.nav.dataset.sheet).toBeUndefined();
  });
});

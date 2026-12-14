import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { OverviewProject, Zone } from '../../../src/lib/types';
import { CLEARING_RADIUS, layoutSpiral, PATH_OFFSET, PATH_STEP, walkOrder } from '../../../src/orchard/spiral';

const project = (id: string, zone: Zone, t: number | null): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: t === null ? null : { t, m: 'init' },
});

const orchard: OverviewProject[] = [
  project('kept', 'grove', 1781476314),
  project('ehlo', 'grove', null),
  project('pancakemaker', 'grove', 1772064000),
  project('open-points', 'grove', 1795996800),
  project('meditate-cli', 'grove', 1780358400),
  project('talk-cli', 'grove', 1780876800),
  project('pilgrim-landing', 'grove', 1773619200),
  project('compound-engineering-plugin', 'vault', 1760000000),
];

const radius = (p: { x: number; z: number }): number => Math.hypot(p.x, p.z);

describe('walkOrder', () => {
  it('walks the vault first, then the grove by planting date, then trees not yet planted', () => {
    // #when
    const order = walkOrder(orchard).map((i) => orchard[i].entry.id);

    // #then
    expect(order).toEqual(['compound-engineering-plugin', 'pancakemaker', 'pilgrim-landing', 'meditate-cli', 'talk-cli', 'kept', 'open-points', 'ehlo']);
  });
});

describe('layoutSpiral', () => {
  it('places every tree the same way on every run', () => {
    // #when
    const a = layoutSpiral(orchard);
    const b = layoutSpiral(orchard);

    // #then
    expect(a.positions).toEqual(b.positions);
  });

  it('moves inward along the walk', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const radii = layout.order.map((i) => radius(layout.positions[i]));

    // #then
    radii.slice(1).forEach((r, k) => expect(r).toBeLessThan(radii[k]));
  });

  it('keeps every pair of trees at least 18 units apart', () => {
    // #given
    const { positions } = layoutSpiral(orchard);

    // #when
    let closest = Infinity;
    positions.forEach((a, i) => positions.slice(i + 1).forEach((b) => (closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z)))));

    // #then
    expect(closest).toBeGreaterThanOrEqual(18);
  });

  it('puts the entrance on the +z side, facing the opening camera', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const entrance = layout.positions[layout.order[0]];

    // #then
    expect(entrance.x).toBeCloseTo(0, 5);
    expect(entrance.z).toBeGreaterThan(CLEARING_RADIUS);
  });

  it('lists the opening, one station per tree in walk order, then the clearing', () => {
    // #given
    const layout = layoutSpiral(orchard);

    // #when
    const kinds = layout.stations.map((s) => s.kind);
    const trees = layout.stations.flatMap((s) => (s.kind === 'tree' ? [s.project] : []));

    // #then
    expect(kinds).toEqual(['opening', ...orchard.map(() => 'tree'), 'clearing']);
    expect(trees).toEqual(layout.order);
  });

  it('draws a continuous path from outside the entrance to the clearing edge', () => {
    // #given
    const layout = layoutSpiral(orchard);
    const first = layout.path[0];
    const last = layout.path[layout.path.length - 1];

    // #when
    const gaps = layout.path.slice(1).map((p, k) => Math.hypot(p.x - layout.path[k].x, p.z - layout.path[k].z));

    // #then
    expect(radius(first)).toBeGreaterThan(radius(layout.positions[layout.order[0]]));
    expect(radius(last)).toBeLessThan(CLEARING_RADIUS + PATH_OFFSET + 1);
    expect(Math.max(...gaps)).toBeLessThan(PATH_STEP * 1.5);
  });

  it('centers the vault on its trees and has no vault center without vault trees', () => {
    // #given
    const withVault = layoutSpiral(orchard);
    const groveOnly = layoutSpiral(orchard.filter((p) => p.entry.zone === 'grove'));

    // #when
    const vaultIndex = orchard.findIndex((p) => p.entry.zone === 'vault');

    // #then
    expect(withVault.vaultCenter).toEqual(withVault.positions[vaultIndex]);
    expect(groveOnly.vaultCenter).toBeNull();
  });

  it('handles a single tree and an empty orchard', () => {
    // #when
    const one = layoutSpiral([project('solo', 'grove', 1)]);
    const none = layoutSpiral([]);

    // #then
    expect(one.stations.map((s) => s.kind)).toEqual(['opening', 'tree', 'clearing']);
    expect(none.stations.map((s) => s.kind)).toEqual(['opening', 'clearing']);
    expect(Number.isFinite(none.outerRadius)).toBe(true);
  });

  it.each([
    ['an empty orchard', [] as OverviewProject[]],
    ['a single tree', [project('solo', 'grove', 1)]],
  ])('keeps every position, outward vector and path point finite for %s', (_label, projects) => {
    // #given
    const layout = layoutSpiral(projects);

    // #when
    const points = [...layout.positions, ...layout.outward, ...layout.path];

    // #then
    expect(layout.path.length).toBeGreaterThan(0);
    expect(points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);
  });

  it('walks a vault-only orchard and centers the vault on its trees', () => {
    // #given
    const vaultOnly = [project('a', 'vault', 3), project('b', 'vault', 1)];

    // #when
    const layout = layoutSpiral(vaultOnly);

    // #then
    expect(layout.order).toEqual([0, 1]);
    expect(layout.stations.map((s) => s.kind)).toEqual(['opening', 'tree', 'tree', 'clearing']);
    expect(layout.vaultCenter?.x).toBeCloseTo((layout.positions[0].x + layout.positions[1].x) / 2);
    expect(layout.vaultCenter?.z).toBeCloseTo((layout.positions[0].z + layout.positions[1].z) / 2);
  });

  it('walks an orchard of unplanted trees in listed order', () => {
    // #given
    const unplanted = [project('x', 'grove', null), project('y', 'grove', null), project('z', 'grove', null)];

    // #when
    const layout = layoutSpiral(unplanted);

    // #then
    expect(layout.order).toEqual([0, 1, 2]);
    expect(layout.positions.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);
    expect(layout.vaultCenter).toBeNull();
  });
});

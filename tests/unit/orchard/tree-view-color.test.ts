import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import { PALETTE } from '../../../src/orchard/seasons';
import { createTreeView } from '../../../src/orchard/tree-view';
import { sapColor, treeNear } from '../../../src/orchard/tree-traits';
import { fakeViewContext } from './fake-view-context';

const project = (zone: 'grove' | 'vault' = 'grove') => seedlingOverview({ id: 'apple', name: 'apple', tagline: 't', kind: 'app', zone, links: [] });

describe('a tree’s own color', () => {
  it('paints glyphs, near glyphs, branches and sap flares from the given color', () => {
    // #when
    const view = createTreeView(project(), project().glyphs, [], fakeViewContext(), { color: 0x937aff });

    // #then
    expect(view.baseFar).toBe(0x937aff);
    expect(view.baseNear).toBe(treeNear(0x937aff));
    expect((view.branches.material.uniforms.uColor.value as THREE.Color).getHex()).toBe(new THREE.Color(0x937aff).getHex());
    expect((view.points.material.uniforms.uBoostColor.value as THREE.Color).getHex()).toBe(new THREE.Color(sapColor(0x937aff)).getHex());
  });

  it('falls back to the zone palette without a color', () => {
    // #when
    const view = createTreeView(project('vault'), project('vault').glyphs, [], fakeViewContext());

    // #then
    expect(view.baseFar).toBe(PALETTE.vault);
  });
});

import * as THREE from 'three';
import { layoutAtlas } from '../../../src/orchard/atlas-layout';
import { NOT_GROWING } from '../../../src/orchard/growth';
import { createBreezeUniforms } from '../../../src/orchard/materials';
import type { ViewContext } from '../../../src/orchard/tree-view';

export function fakeViewContext(charset = "+*·:'01|.,~ Jan0123456789"): ViewContext {
  return {
    atlas: layoutAtlas(Array.from(charset)),
    texture: new THREE.Texture(),
    uScale: { value: 1 },
    uSky: { value: 1 },
    uGrow: { value: NOT_GROWING },
    breeze: createBreezeUniforms(),
  };
}

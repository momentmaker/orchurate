import * as THREE from 'three';
import { NOT_GROWING } from './growth';
import { PALETTE } from './seasons';

export type SharedUniform = { value: number };

const GLYPH_VERTEX = /* glsl */ `
  attribute float aGlyph;
  attribute float aBoost;
  attribute float aAlpha;
  attribute float aBirth;
  uniform float uGrow;
  uniform float uScale;
  uniform float uSize;
  uniform float uGlyphDistance;
  varying float vGlyph;
  varying float vNear;
  varying float vBoost;
  varying float vAlpha;
  #ifdef TINT
  attribute float aTint;
  varying float vTint;
  #endif
  void main() {
    #ifdef TINT
    vTint = aTint;
    #endif
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.1);
    vNear = clamp((uGlyphDistance - dist) / (uGlyphDistance * 0.5), 0.0, 1.0);
    vGlyph = aGlyph;
    vBoost = aBoost;
    vAlpha = aAlpha * step(aBirth, uGrow);
    gl_PointSize = uSize * (1.0 + aBoost * 0.8) * uScale / dist;
    gl_Position = projectionMatrix * mv;
  }
`;

const GLYPH_FRAGMENT = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform vec3 uFarColor;
  uniform vec3 uNearColor;
  uniform vec3 uBoostColor;
  uniform float uSky;
  uniform float uHighlight;
  uniform float uAlpha;
  varying float vGlyph;
  varying float vNear;
  varying float vBoost;
  varying float vAlpha;
  #ifdef TINT
  uniform vec3 uTintColor;
  varying float vTint;
  #endif
  void main() {
    vec2 cell = vec2(mod(vGlyph, uGrid.x), floor(vGlyph / uGrid.x));
    float glyphA = texture2D(uAtlas, (cell + gl_PointCoord) / uGrid).a;
    float dotA = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5));
    float a = mix(dotA, glyphA, vNear) * vAlpha * uAlpha * (0.22 + 0.18 * vNear + 0.6 * vBoost);
    if (a < 0.02) discard;
    vec3 c = mix(mix(uFarColor, uNearColor, vNear), uBoostColor, vBoost);
    #ifdef TINT
    c = mix(c, uTintColor, vTint);
    #endif
    gl_FragColor = vec4(c * uSky * uHighlight, a);
    #include <colorspace_fragment>
  }
`;

const DISC_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBirth;
  uniform float uGrow;
  uniform float uScale;
  uniform float uSize;
  varying float vPhase;
  varying float vShow;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vPhase = aPhase;
    vShow = step(aBirth, uGrow);
    gl_PointSize = uSize * aSize * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uSky;
  uniform float uAlpha;
  uniform float uTime;
  uniform float uTwinkle;
  varying float vPhase;
  varying float vShow;
  void main() {
    float twinkle = 1.0 - uTwinkle * 0.5 * (1.0 + sin(uTime * 1.7 + vPhase));
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * uAlpha * twinkle * vShow;
    if (a < 0.02) discard;
    gl_FragColor = vec4(uColor * uSky, a);
    #include <colorspace_fragment>
  }
`;

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

export function createGlyphMaterial(o: {
  texture: THREE.Texture;
  cols: number;
  rows: number;
  far: number;
  near: number;
  uScale: SharedUniform;
  uSky: SharedUniform;
  uGrow?: SharedUniform;
  tint?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: o.tint === undefined ? {} : { TINT: '' },
    uniforms: {
      uAtlas: { value: o.texture },
      uGrid: { value: new THREE.Vector2(o.cols, o.rows) },
      uScale: o.uScale,
      uSky: o.uSky,
      uSize: { value: 0.3 },
      uGlyphDistance: { value: 26 },
      uFarColor: { value: new THREE.Color(o.far) },
      uNearColor: { value: new THREE.Color(o.near) },
      uBoostColor: { value: new THREE.Color(PALETTE.amber) },
      uHighlight: { value: 1 },
      uAlpha: { value: 1 },
      uGrow: o.uGrow ?? { value: NOT_GROWING },
      uTintColor: { value: new THREE.Color(o.tint ?? 0) },
    },
    vertexShader: GLYPH_VERTEX,
    fragmentShader: GLYPH_FRAGMENT,
    ...additive,
  });
}

export function createDiscMaterial(o: { color: number; size: number; uScale: SharedUniform; uSky: SharedUniform; uGrow?: SharedUniform }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(o.color) },
      uSize: { value: o.size },
      uScale: o.uScale,
      uSky: o.uSky,
      uAlpha: { value: 1 },
      uTime: { value: 0 },
      uTwinkle: { value: 0 },
      uGrow: o.uGrow ?? { value: NOT_GROWING },
    },
    vertexShader: DISC_VERTEX,
    fragmentShader: DISC_FRAGMENT,
    ...additive,
  });
}

const BRANCH_VERTEX = /* glsl */ `
  attribute float aBirth;
  uniform float uGrow;
  varying float vShow;
  void main() {
    vShow = step(aBirth, uGrow);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BRANCH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vShow;
  void main() {
    if (vShow < 0.5) discard;
    gl_FragColor = vec4(uColor, uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createBranchMaterial(o: { color: number; uGrow: SharedUniform }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0.22 }, uGrow: o.uGrow },
    vertexShader: BRANCH_VERTEX,
    fragmentShader: BRANCH_FRAGMENT,
    ...additive,
  });
}

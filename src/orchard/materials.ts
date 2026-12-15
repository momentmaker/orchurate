import * as THREE from 'three';
import { NOT_GROWING } from './growth';
import { BREEZE_AMPLITUDE, BREEZE_REF_HEIGHT, GUST_WIDTH } from './breeze';
import { GLOW_AHEAD, GLOW_BOOST } from './path-glow';
import { PALETTE } from './seasons';

export type SharedUniform = { value: number };

export interface BreezeUniforms {
  uBreeze: { value: THREE.Vector4 };
  uBreezeOrigin: { value: THREE.Vector2 };
  uBreezeIdle: SharedUniform;
  uBreezeTime: SharedUniform;
}

export function createBreezeUniforms(): BreezeUniforms {
  return {
    uBreeze: { value: new THREE.Vector4(1, 0, 0, 0) },
    uBreezeOrigin: { value: new THREE.Vector2(0, 0) },
    uBreezeIdle: { value: 0 },
    uBreezeTime: { value: 0 },
  };
}

export function calmBreeze(u: BreezeUniforms): () => void {
  const strength = u.uBreeze.value.w;
  const idle = u.uBreezeIdle.value;
  u.uBreeze.value.w = 0;
  u.uBreezeIdle.value = 0;
  return () => {
    u.uBreeze.value.w = strength;
    u.uBreezeIdle.value = idle;
  };
}

const BREEZE_CHUNK = /* glsl */ `
  #ifdef BREEZE
  uniform vec4 uBreeze;
  uniform vec2 uBreezeOrigin;
  uniform float uBreezeIdle;
  uniform float uBreezeTime;
  const vec2 IDLE_DIRECTION = normalize(vec2(0.8, 0.6));
  vec3 breezeOffset(vec3 world) {
    float h = clamp(world.y / ${BREEZE_REF_HEIGHT.toFixed(1)}, 0.0, 1.0);
    h *= h;
    float along = dot(world.xz - uBreezeOrigin, uBreeze.xy);
    float d = (along - uBreeze.z) / ${GUST_WIDTH.toFixed(1)};
    float gust = uBreeze.w * exp(-d * d);
    float idle = uBreezeIdle * sin(uBreezeTime * 0.6 + world.x * 0.15 + world.z * 0.1);
    vec2 push = uBreeze.xy * ${BREEZE_AMPLITUDE.toFixed(2)} * gust + IDLE_DIRECTION * idle;
    return vec3(push.x, 0.0, push.y) * h;
  }
  #endif
`;

const BREEZE_POSITION = /* glsl */ `
    vec4 world = modelMatrix * vec4(position, 1.0);
    #ifdef BREEZE
    world.xyz += breezeOffset(world.xyz);
    #endif
    vec4 mv = viewMatrix * world;
`;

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
  #ifdef TREE_COLOR
  attribute vec3 aColor;
  varying vec3 vColor;
  #endif
${BREEZE_CHUNK}
  void main() {
    #ifdef TINT
    vTint = aTint;
    #endif
    #ifdef TREE_COLOR
    vColor = aColor;
    #endif
${BREEZE_POSITION}    float dist = max(-mv.z, 0.1);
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
  #ifdef TREE_COLOR
  varying vec3 vColor;
  #endif
  void main() {
    vec2 cell = vec2(mod(vGlyph, uGrid.x), floor(vGlyph / uGrid.x));
    float glyphA = texture2D(uAtlas, (cell + gl_PointCoord) / uGrid).a;
    float dotA = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5));
    float a = mix(dotA, glyphA, vNear) * vAlpha * uAlpha * (0.22 + 0.18 * vNear + 0.6 * vBoost);
    if (a < 0.02) discard;
    vec3 far = uFarColor;
    #ifdef TREE_COLOR
    far = vColor;
    #endif
    vec3 c = mix(mix(far, uNearColor, vNear), uBoostColor, vBoost);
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
  #ifdef TREE_COLOR
  attribute vec3 aColor;
  varying vec3 vColor;
  #endif
  #ifdef GLOW
  attribute float aAlong;
  uniform float uAlong;
  varying float vGlow;
  #endif
  #ifdef POINT_LIMIT
  uniform float uMaxPoint;
  varying float vFit;
  #endif
${BREEZE_CHUNK}
  void main() {
${BREEZE_POSITION}    vPhase = aPhase;
    #ifdef TREE_COLOR
    vColor = aColor;
    #endif
    vShow = step(aBirth, uGrow);
    #ifdef GLOW
    float ahead = aAlong - uAlong;
    vGlow = smoothstep(0.0, 2.0, ahead) * smoothstep(${GLOW_AHEAD.toFixed(1)}, ${(GLOW_AHEAD - 5).toFixed(1)}, ahead);
    #endif
    gl_PointSize = uSize * aSize * uScale / max(-mv.z, 0.1);
    #ifdef POINT_LIMIT
    vFit = clamp(2.0 - gl_PointSize / uMaxPoint, 0.0, 1.0);
    gl_PointSize = min(gl_PointSize, uMaxPoint);
    #endif
    gl_Position = projectionMatrix * mv;
  }
`;

const DISC_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uSky;
  uniform float uAlpha;
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uRate;
  uniform float uCutoff;
  varying float vPhase;
  varying float vShow;
  #ifdef GLOW
  varying float vGlow;
  #endif
  #ifdef TREE_COLOR
  varying vec3 vColor;
  #endif
  #ifdef POINT_LIMIT
  varying float vFit;
  #endif
  void main() {
    float twinkle = 1.0 - uTwinkle * 0.5 * (1.0 + sin(uTime * uRate + vPhase));
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * uAlpha * twinkle * vShow;
    #ifdef POINT_LIMIT
    a *= vFit;
    #endif
    if (a < uCutoff) discard;
    vec3 color = uColor;
    #ifdef TREE_COLOR
    color = vColor;
    #endif
    color *= uSky;
    #ifdef GLOW
    color *= 1.0 + ${GLOW_BOOST.toFixed(1)} * vGlow;
    #endif
    gl_FragColor = vec4(color, a);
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
  breeze?: BreezeUniforms;
  vertexColors?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: { ...(o.tint === undefined ? {} : { TINT: '' }), ...(o.breeze ? { BREEZE: '' } : {}), ...(o.vertexColors ? { TREE_COLOR: '' } : {}) },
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
      ...(o.breeze ?? {}),
    },
    vertexShader: GLYPH_VERTEX,
    fragmentShader: GLYPH_FRAGMENT,
    ...additive,
  });
}

export function createDiscMaterial(o: {
  color: number;
  size: number;
  uScale: SharedUniform;
  uSky: SharedUniform;
  uGrow?: SharedUniform;
  breeze?: BreezeUniforms;
  glow?: SharedUniform;
  vertexColors?: boolean;
  maxPoint?: number;
  cutoff?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: {
      ...(o.breeze ? { BREEZE: '' } : {}),
      ...(o.glow ? { GLOW: '' } : {}),
      ...(o.vertexColors ? { TREE_COLOR: '' } : {}),
      ...(o.maxPoint === undefined ? {} : { POINT_LIMIT: '' }),
    },
    uniforms: {
      uColor: { value: new THREE.Color(o.color) },
      uSize: { value: o.size },
      uScale: o.uScale,
      uSky: o.uSky,
      uAlpha: { value: 1 },
      uTime: { value: 0 },
      uTwinkle: { value: 0 },
      uRate: { value: 1.7 },
      uMaxPoint: { value: o.maxPoint ?? 1 },
      uCutoff: { value: o.cutoff ?? 0.02 },
      uGrow: o.uGrow ?? { value: NOT_GROWING },
      ...(o.glow ? { uAlong: o.glow } : {}),
      ...(o.breeze ?? {}),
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
${BREEZE_CHUNK}
  void main() {
    vShow = step(aBirth, uGrow);
    vec4 world = modelMatrix * vec4(position, 1.0);
    #ifdef BREEZE
    world.xyz += breezeOffset(world.xyz);
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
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

export function createBranchMaterial(o: { color: number; uGrow: SharedUniform; breeze?: BreezeUniforms }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: o.breeze ? { BREEZE: '' } : {},
    uniforms: { uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0.22 }, uGrow: o.uGrow, ...(o.breeze ?? {}) },
    vertexShader: BRANCH_VERTEX,
    fragmentShader: BRANCH_FRAGMENT,
    ...additive,
  });
}

const SPARK_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aBirth;
  uniform float uTime;
  uniform float uGrow;
  uniform float uScale;
  uniform float uSize;
  varying vec3 vColor;
  varying float vFade;
  const float LIFE = 6.0;
  const float RISE = 3.0;
  void main() {
    float age = mod(uTime + aPhase, LIFE) / LIFE;
    vec4 mv = viewMatrix * modelMatrix * vec4(position + vec3(0.0, age * RISE, 0.0), 1.0);
    vColor = aColor;
    vFade = smoothstep(0.0, 0.15, age) * (1.0 - age) * step(aBirth, uGrow);
    gl_PointSize = uSize * uScale / max(-mv.z, 0.1);
    gl_Position = projectionMatrix * mv;
  }
`;

const SPARK_FRAGMENT = /* glsl */ `
  uniform float uSky;
  uniform float uAlpha;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vFade * uAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor * uSky, a);
    #include <colorspace_fragment>
  }
`;

export function createSparkMaterial(o: { uScale: SharedUniform; uSky: SharedUniform; uGrow: SharedUniform }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uScale: o.uScale, uSky: o.uSky, uGrow: o.uGrow, uTime: { value: 0 }, uSize: { value: 0.12 }, uAlpha: { value: 1 } },
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    ...additive,
  });
}

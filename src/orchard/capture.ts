import * as THREE from 'three';
import { calmBreeze } from './materials';
import { MARKERS_LAYER } from './markers-view';
import type { OrchardHandle } from './scene';
import { PALETTE } from './seasons';

export type CaptureChoice = 'screen' | 'desktop5k' | 'phone' | 'golden';

export interface CaptureSize {
  width: number;
  height: number;
  capped: boolean;
}

export interface ScreenPoint {
  x: number;
  y: number;
  depth: number;
  char: string;
}

export const GOLD = PALETTE.gold;
const GOLD_NEAR = 0xfffbe0;
const ASCII_COLS = 160;
const ASCII_ROWS = 60;

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function captureSize(choice: CaptureChoice, viewport: { width: number; height: number }, dpr: number, maxSize: number): CaptureSize {
  const base =
    choice === 'desktop5k'
      ? { width: 5120, height: 2880 }
      : choice === 'phone'
        ? { width: 1290, height: 2796 }
        : { width: Math.round(viewport.width * dpr), height: Math.round(viewport.height * dpr) };
  const scale = Math.min(1, maxSize / Math.max(base.width, base.height));
  return { width: Math.max(1, Math.floor(base.width * scale)), height: Math.max(1, Math.floor(base.height * scale)), capped: scale < 1 };
}

export function asciiGrid(points: ScreenPoint[], cols = ASCII_COLS, rows = ASCII_ROWS): string[] {
  const chars: string[][] = Array.from({ length: rows }, () => Array<string>(cols).fill(' '));
  const depth: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(Infinity));
  for (const p of points) {
    const c = Math.min(cols - 1, Math.max(0, Math.floor(p.x * cols)));
    const r = Math.min(rows - 1, Math.max(0, Math.floor(p.y * rows)));
    if (p.depth < depth[r][c]) {
      depth[r][c] = p.depth;
      chars[r][c] = p.char;
    }
  }
  return chars.map((row) => row.join('').trimEnd());
}

export function asciiDocument(lines: string[], stamp: string): string {
  return `orchurate · ${stamp}\n${lines.join('\n')}\n`;
}

export function captureStamp(date: Date, season: string): string {
  return `${isoDay(date)} · ${season}`;
}

export function captureFilename(date: Date, label: string | null, ext: string): string {
  return `orchurate-${isoDay(date)}${label ? `-${label}` : ''}.${ext}`;
}

export function renderLimit(maxTexture: number, maxRenderbuffer: number, maxViewport: [number, number]): number {
  return Math.min(maxTexture, maxRenderbuffer, maxViewport[0], maxViewport[1]);
}

export function maxRenderSize(renderer: THREE.WebGLRenderer): number {
  const gl = renderer.getContext();
  const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  return renderLimit(renderer.capabilities.maxTextureSize, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, [viewport[0], viewport[1]]);
}

function paintGold(scene: THREE.Scene): () => void {
  const saved: Array<{ material: THREE.ShaderMaterial; far: THREE.Color; near: THREE.Color }> = [];
  scene.traverse((object) => {
    const material = (object as THREE.Points).material as THREE.ShaderMaterial | undefined;
    if (!material || !(material instanceof THREE.ShaderMaterial) || !material.uniforms.uFarColor) return;
    saved.push({ material, far: material.uniforms.uFarColor.value.clone(), near: material.uniforms.uNearColor.value.clone() });
    material.uniforms.uFarColor.value.set(GOLD);
    material.uniforms.uNearColor.value.set(GOLD_NEAR);
  });
  return () => {
    for (const s of saved) {
      s.material.uniforms.uFarColor.value.copy(s.far);
      s.material.uniforms.uNearColor.value.copy(s.near);
    }
  };
}

export function hideLayer(scene: THREE.Scene, name: string): () => void {
  const layer = scene.getObjectByName(name);
  const wasVisible = layer?.visible ?? false;
  if (layer) layer.visible = false;
  return () => {
    if (layer) layer.visible = wasVisible;
  };
}

async function pixelsToPng(pixels: Uint8Array, size: CaptureSize, stamp: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas unavailable for capture');
  const image = g.createImageData(size.width, size.height);
  const rowBytes = size.width * 4;
  for (let y = 0; y < size.height; y++) {
    image.data.set(pixels.subarray((size.height - 1 - y) * rowBytes, (size.height - y) * rowBytes), y * rowBytes);
  }
  g.putImageData(image, 0, 0);
  const fontPx = Math.max(12, Math.round(size.height * 0.018));
  g.font = `${fontPx}px "JetBrains Mono", ui-monospace, monospace`;
  g.fillStyle = 'rgba(207, 239, 255, 0.75)';
  g.textAlign = 'right';
  g.textBaseline = 'bottom';
  g.fillText(`orchurate · ${stamp}`, size.width - fontPx, size.height - fontPx);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'));
}

export async function renderPng(handle: OrchardHandle, size: CaptureSize, opts: { golden: boolean; stamp: string }): Promise<Blob> {
  const { renderer, camera, scene, ctx } = handle;
  const target = new THREE.WebGLRenderTarget(size.width, size.height);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const previous = { aspect: camera.aspect, scale: ctx.uScale.value };
  const pixels = new Uint8Array(size.width * size.height * 4);
  let restoreColors: () => void = () => undefined;
  const restoreMarkers = hideLayer(scene, MARKERS_LAYER);
  const restoreBreeze = calmBreeze(ctx.breeze);
  try {
    if (opts.golden) restoreColors = paintGold(scene);
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    ctx.uScale.value = size.height * 0.5;
    renderer.setRenderTarget(target);
    const gl = renderer.getContext();
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error(`the graphics card could not make a render target of ${size.width}×${size.height}`);
    }
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, size.width, size.height, pixels);
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    restoreColors();
    restoreMarkers();
    restoreBreeze();
    camera.aspect = previous.aspect;
    camera.updateProjectionMatrix();
    ctx.uScale.value = previous.scale;
    handle.requestRender();
  }
  return pixelsToPng(pixels, size, opts.stamp);
}

export function asciiFromScene(handle: OrchardHandle): string[] {
  const v = new THREE.Vector3();
  const points: ScreenPoint[] = [];
  for (const view of handle.views) {
    const pos = view.built.glyphPositions;
    const n = Math.min(view.glyphCount, view.points.geometry.drawRange.count);
    for (let i = 0; i < n; i++) {
      const char = view.chars[i];
      if (!char || /\s/.test(char)) continue;
      v.set(pos[i * 3] + view.group.position.x, pos[i * 3 + 1], pos[i * 3 + 2] + view.group.position.z).project(handle.camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      points.push({ x: (v.x + 1) / 2, y: (1 - v.y) / 2, depth: v.z, char });
    }
  }
  return asciiGrid(points);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

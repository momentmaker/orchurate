import type { AtlasLayout } from './atlas-layout';

export const ATLAS_CELL = 48;

export async function drawAtlas(layout: AtlasLayout, fontFamily = 'JetBrains Mono'): Promise<HTMLCanvasElement> {
  const font = `${ATLAS_CELL * 0.72}px "${fontFamily}", ui-monospace, monospace`;
  await document.fonts.load(font);
  const canvas = document.createElement('canvas');
  canvas.width = layout.cols * ATLAS_CELL;
  canvas.height = layout.rows * ATLAS_CELL;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable for the glyph atlas');
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font;
  layout.chars.forEach((c, i) => {
    const x = (i % layout.cols) * ATLAS_CELL + ATLAS_CELL / 2;
    const y = Math.floor(i / layout.cols) * ATLAS_CELL + ATLAS_CELL / 2;
    ctx.fillText(c, x, y);
  });
  return canvas;
}

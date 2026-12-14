import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { asciiDocument, asciiGrid, captureFilename, captureSize, captureStamp, hideLayer, renderLimit } from '../../../src/orchard/capture';

describe('captureSize', () => {
  it('uses the window size times pixel density for "screen"', () => {
    // #then
    expect(captureSize('screen', { width: 1440, height: 900 }, 2, 16384)).toEqual({ width: 2880, height: 1800, capped: false });
  });

  it('uses fixed sizes for 5K and phone', () => {
    // #then
    expect(captureSize('desktop5k', { width: 1, height: 1 }, 1, 16384)).toEqual({ width: 5120, height: 2880, capped: false });
    expect(captureSize('phone', { width: 1, height: 1 }, 1, 16384)).toEqual({ width: 1290, height: 2796, capped: false });
  });

  it('caps to the GPU limit and keeps the aspect ratio', () => {
    // #when
    const size = captureSize('desktop5k', { width: 1, height: 1 }, 1, 4096);

    // #then
    expect(size).toEqual({ width: 4096, height: 2304, capped: true });
    expect(size.width / size.height).toBeCloseTo(5120 / 2880, 2);
  });
});

describe('ASCII export', () => {
  it('places glyphs on a grid; the nearest wins', () => {
    // #given
    const points = [
      { x: 0, y: 0, depth: 0.5, char: 'a' },
      { x: 0.001, y: 0.001, depth: 0.2, char: 'b' },
      { x: 0.99, y: 0.99, depth: 0.3, char: 'z' },
    ];

    // #when
    const lines = asciiGrid(points, 4, 2);

    // #then
    expect(lines).toEqual(['b', '   z']);
  });

  it('writes a stamped document', () => {
    // #then
    expect(asciiDocument(['ab'], '2026-12-13 · autumn')).toBe('orchurate · 2026-12-13 · autumn\nab\n');
  });
});

describe('names and stamps', () => {
  const date = new Date(2026, 11, 13, 22, 5);
  it('stamps the date and season', () => {
    // #then
    expect(captureStamp(date, 'autumn')).toBe('2026-12-13 · autumn');
  });
  it('names downloads by date and size', () => {
    // #then
    expect(captureFilename(date, '5k', 'png')).toBe('orchurate-2026-12-13-5k.png');
    expect(captureFilename(date, null, 'txt')).toBe('orchurate-2026-12-13.txt');
  });
});

describe('renderLimit', () => {
  it('takes the smallest of the texture, renderbuffer and viewport limits', () => {
    // #then
    expect(renderLimit(16384, 16384, [8192, 8192])).toBe(8192);
    expect(renderLimit(4096, 16384, [16384, 16384])).toBe(4096);
    expect(renderLimit(16384, 16384, [16384, 4000])).toBe(4000);
  });
});

describe('hideLayer', () => {
  const sceneWith = (name: string, visible = true) => {
    const scene = new THREE.Scene();
    const layer = new THREE.Points();
    layer.name = name;
    layer.visible = visible;
    scene.add(layer, Object.assign(new THREE.Points(), { name: 'weather' }));
    return { scene, layer, weather: scene.getObjectByName('weather')! };
  };

  it('hides the named layer, leaves weather showing and restores on demand', () => {
    // #given
    const { scene, layer, weather } = sceneWith('markers');

    // #when
    const restore = hideLayer(scene, 'markers');

    // #then
    expect(layer.visible).toBe(false);
    expect(weather.visible).toBe(true);
    restore();
    expect(layer.visible).toBe(true);
  });

  it('keeps a layer hidden that was already hidden', () => {
    // #given
    const { scene, layer } = sceneWith('markers', false);

    // #when
    hideLayer(scene, 'markers')();

    // #then
    expect(layer.visible).toBe(false);
  });

  it('does nothing when the scene has no such layer', () => {
    // #then
    expect(() => hideLayer(new THREE.Scene(), 'markers')()).not.toThrow();
  });
});

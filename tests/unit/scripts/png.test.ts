import { describe, expect, it } from 'vitest';
import { pngSize } from '../../../scripts/png';

describe('pngSize', () => {
  it('reads width and height from the IHDR chunk', () => {
    // #given
    const header = new Uint8Array(24);
    header.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(header.buffer).setUint32(16, 1200);
    new DataView(header.buffer).setUint32(20, 630);

    // #then
    expect(pngSize(header)).toEqual({ width: 1200, height: 630 });
  });

  it('rejects files that are not PNGs', () => {
    // #then
    expect(() => pngSize(new Uint8Array(24))).toThrow('not a PNG');
  });
});

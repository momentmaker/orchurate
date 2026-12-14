import { describe, expect, it } from 'vitest';
import { countLines, isBinary, isSkippedPath, looksGenerated } from '../../../harvest/filters';

describe('isSkippedPath', () => {
  it.each([
    'node_modules/x/index.js',
    'packages/a/node_modules/y.js',
    'dist/app.js',
    'build/out.js',
    'vendor/lib.go',
    'target/debug/main',
    'coverage/lcov.info',
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'Cargo.lock',
    'go.sum',
    'web/app.min.js',
    'styles/site.min.css',
    'assets/logo.png',
    'img/photo.JPG',
    'fonts/a.woff2',
    'audio/bell.mp3',
    'docs/manual.pdf',
    '.DS_Store',
  ])('skips %s', (path) => {
    // #then
    expect(isSkippedPath(path)).toBe(true);
  });

  it.each(['src/main.ts', 'README.md', 'src/lib/build-tree.ts', 'Cargo.toml', 'index.html'])('keeps %s', (path) => {
    // #then
    expect(isSkippedPath(path)).toBe(false);
  });
});

describe('isBinary', () => {
  it('detects a NUL byte', () => {
    // #then
    expect(isBinary(new Uint8Array([0x50, 0x4e, 0x00, 0x47]))).toBe(true);
  });

  it('accepts text', () => {
    // #then
    expect(isBinary(new TextEncoder().encode('const a = 1;\n'))).toBe(false);
  });
});

describe('countLines', () => {
  it('counts lines with and without a trailing newline', () => {
    // #then
    expect(countLines('')).toBe(0);
    expect(countLines('a')).toBe(1);
    expect(countLines('a\n')).toBe(1);
    expect(countLines('a\nb')).toBe(2);
    expect(countLines('a\nb\n')).toBe(2);
  });
});

describe('looksGenerated', () => {
  it('flags files with very long average lines', () => {
    // #then
    expect(looksGenerated('x'.repeat(5000), 1)).toBe(true);
  });

  it('accepts normal source', () => {
    // #then
    expect(looksGenerated('const a = 1;\nconst b = 2;\n', 2)).toBe(false);
  });
});

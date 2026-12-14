const SKIPPED_DIRS = new Set([
  'node_modules', 'dist', 'build', 'vendor', '.git', 'coverage', '.next', 'out', 'target',
  '__pycache__', '.venv', '.turbo', '.cache',
]);

const LOCKFILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'Cargo.lock', 'poetry.lock',
  'Gemfile.lock', 'composer.lock', 'go.sum', 'Podfile.lock', 'Package.resolved',
]);

const BINARY_EXTENSIONS = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'svg', 'bmp', 'tiff', 'heic',
  'mp3', 'wav', 'ogg', 'm4a', 'flac', 'mp4', 'mov', 'webm', 'mkv',
  'woff', 'woff2', 'ttf', 'otf', 'eot',
  'pdf', 'zip', 'gz', 'tar', 'tgz', '7z', 'rar', 'wasm', 'bin', 'exe', 'dll', 'so', 'dylib',
  'sqlite', 'db', 'psd', 'sketch', 'fig',
]);

const GENERATED_AVERAGE_LINE = 400;

export function isSkippedPath(path: string): boolean {
  const parts = path.split('/');
  const base = parts[parts.length - 1];
  if (parts.slice(0, -1).some((dir) => SKIPPED_DIRS.has(dir))) return true;
  if (LOCKFILES.has(base) || base === '.DS_Store') return true;
  if (/\.min\.[a-z0-9]+$/i.test(base)) return true;
  const dot = base.lastIndexOf('.');
  return dot > 0 && BINARY_EXTENSIONS.has(base.slice(dot + 1).toLowerCase());
}

export function isBinary(buf: Uint8Array): boolean {
  return buf.subarray(0, 8000).includes(0);
}

export function countLines(content: string): number {
  if (content === '') return 0;
  const parts = content.split('\n').length;
  return content.endsWith('\n') ? parts - 1 : parts;
}

export function looksGenerated(content: string, lines: number): boolean {
  return lines > 0 && content.length / lines > GENERATED_AVERAGE_LINE;
}

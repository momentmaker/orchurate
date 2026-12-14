import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(test|spec)\.ts$/.test(name) ? [path] : [];
  });
}

function bodiesWithoutThen(source: string): string[] {
  const missing: string[] = [];
  const opener = /^\s*(?:it|test)\(\s*(['"`])(.+?)\1/gm;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(source)) !== null) {
    let depth = 0;
    let started = false;
    let end = match.index;
    const arrow = source.indexOf('=>', match.index + match[0].length);
    for (let i = source.indexOf('{', arrow); i < source.length; i++) {
      if (source[i] === '{') {
        depth += 1;
        started = true;
      } else if (source[i] === '}') {
        depth -= 1;
      }
      if (started && depth === 0) {
        end = i;
        break;
      }
    }
    if (!source.slice(match.index, end).includes('// #then')) missing.push(match[2]);
  }
  return missing;
}

describe('test style', () => {
  it('marks the outcome of every test with // #then', () => {
    // #given
    const all = [...files('tests/unit'), ...files('tests/e2e')];

    // #when
    const offenders = all.flatMap((file) => bodiesWithoutThen(readFileSync(file, 'utf8')).map((name) => `${file}: ${name}`));

    // #then
    expect(offenders).toEqual([]);
  });
});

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
  const opener = /^\s*(?:it|test)(\.each)?\(/gm;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(source)) !== null) {
    const title = (match[1] ? /\)\(\s*(['"`])(.+?)\1/ : /\(\s*(['"`])(.+?)\1/).exec(source.slice(match.index));
    if (!title) continue;
    const name = title[2];
    const titleEnd = match.index + title.index + title[0].length;
    const arrow = source.indexOf('=>', titleEnd);
    if (arrow === -1) {
      missing.push(name);
      continue;
    }
    let depth = 0;
    let started = false;
    let end = match.index;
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
    if (!source.slice(match.index, end).includes('// #then')) missing.push(name);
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

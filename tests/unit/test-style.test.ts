import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bodiesWithoutThen } from '../helpers/test-style';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.(test|spec)\.ts$/.test(name) ? [path] : [];
  });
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

describe('bodiesWithoutThen', () => {
  it('ignores braces inside strings, templates, regexes and comments', () => {
    // #given
    const source = [
      "it('has awkward braces', () => {",
      "  const a = '}';",
      '  const b = `${"}"} }`;',
      '  const c = /}/;',
      '  // }',
      '  /* } */',
      '  // #then',
      '  expect(a).toBe(b + c);',
      '});',
    ].join('\n');

    // #when
    const missing = bodiesWithoutThen(source);

    // #then
    expect(missing).toEqual([]);
  });

  it('does not borrow a later test body for a test without a callback body', () => {
    // #given
    const source = [
      "it('has no body', noop);",
      "it('has a body', () => {",
      '  // #then',
      '});',
    ].join('\n');

    // #when
    const missing = bodiesWithoutThen(source);

    // #then
    expect(missing).toEqual(['has no body']);
  });

  it('reports a test whose only #then sits in a later test', () => {
    // #given
    const source = [
      "it('first', () => {",
      '  expect(1).toBe(1);',
      '});',
      "it('second', () => {",
      '  // #then',
      '});',
    ].join('\n');

    // #when
    const missing = bodiesWithoutThen(source);

    // #then
    expect(missing).toEqual(['first']);
  });

  it('checks tests declared with it.each', () => {
    // #given
    const source = ["it.each([1, 2])('doubles %i', (n) => {", '  expect(n * 2).toBeGreaterThan(0);', '});'].join('\n');

    // #when
    const missing = bodiesWithoutThen(source);

    // #then
    expect(missing).toEqual(['doubles %i']);
  });

  it('fails loudly on a title that is not a string literal', () => {
    // #given
    const source = ['it(title, () => {', '  // #then', '});'].join('\n');

    // #then
    expect(() => bodiesWithoutThen(source)).toThrow('line 1');
  });

  it('does not count a #then that only appears in a string', () => {
    // #given
    const source = ["it('fakes it', () => {", "  const s = '// #then';", '});'].join('\n');

    // #when
    const missing = bodiesWithoutThen(source);

    // #then
    expect(missing).toEqual(['fakes it']);
  });
});

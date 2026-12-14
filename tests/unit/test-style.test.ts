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

  it('reads a slash after return as a regex', () => {
    // #given
    const source = ["it('tests with a regex return', () => {", '  const check = (x: string) => { return /}/.test(x); };', '  // #then', '});'].join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual([]);
  });

  it('does not count a #then line inside a multi-line template literal', () => {
    // #given
    const source = ["it('hides it in a template', () => {", '  const s = `', '// #then', '`;', '});'].join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual(['hides it in a template']);
  });

  it('fails loudly on a concatenated title', () => {
    // #given
    const source = ["it('a' + suffix, () => {", '  // #then', '});'].join('\n');

    // #then
    expect(() => bodiesWithoutThen(source)).toThrow('line 1');
  });

  it('accepts a template literal title with interpolation', () => {
    // #given
    const source = ['it(`meets ${name}`, () => {', '  // #then', '});', 'it(`lacks ${name}`, () => {', '});'].join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual(['lacks ${name}']);
  });

  it('checks test.skip, test.only and test.fixme', () => {
    // #given
    const source = ['skip', 'only', 'fixme'].map((mode) => `test.${mode}('${mode}d', async () => {\n  expect(1).toBe(1);\n});`).join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual(['skipd', 'onlyd', 'fixmed']);
  });

  it('checks tagged-template each tables', () => {
    // #given
    const source = ["it.each`", '  a | b', '  ${1} | ${2}', "`('adds', ({ a }) => {", '  expect(a).toBe(1);', '});'].join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual(['adds']);
  });

  it('ignores a conditional test.skip that is not a test', () => {
    // #given
    const source = ["test.skip(enabled, 'not configured');", "test.fixme(isCi, 'flaky on ci');"].join('\n');

    // #then
    expect(bodiesWithoutThen(source)).toEqual([]);
  });
});

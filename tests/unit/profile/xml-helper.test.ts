import { describe, expect, it } from 'vitest';
import { xmlProblems } from '../../helpers/xml';

describe('xmlProblems', () => {
  it('accepts a nested document with a leading comment and entities', () => {
    // #then
    expect(xmlProblems('<!-- hi --><svg a="1"><g><text>&lt;&amp;</text><rect/></g></svg>')).toEqual([]);
  });

  it('flags a mismatched close', () => {
    // #then
    expect(xmlProblems('<svg><g></svg>')).not.toEqual([]);
  });

  it('flags a raw ampersand and a raw angle bracket in text', () => {
    // #then
    expect(xmlProblems('<svg><text>a & b</text></svg>')).not.toEqual([]);
    expect(xmlProblems('<svg><text>a < b</text></svg>')).not.toEqual([]);
  });

  it('flags a control character XML does not allow', () => {
    // #then
    expect(xmlProblems('<svg><text>a\u001bb</text></svg>')).not.toEqual([]);
  });

  it('flags two roots and an unclosed element', () => {
    // #then
    expect(xmlProblems('<a></a><b></b>')).not.toEqual([]);
    expect(xmlProblems('<svg><g>')).not.toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { languageOf, topLanguages } from '../../../src/lib/languages';

describe('topLanguages', () => {
  it('ranks by lines and keeps the top three', () => {
    // #given
    const files = [
      { path: 'a.ts', lines: 100 },
      { path: 'b.tsx', lines: 50 },
      { path: 'c.rs', lines: 120 },
      { path: 'd.py', lines: 10 },
      { path: 'e.css', lines: 30 },
    ];

    // #then
    expect(topLanguages(files)).toEqual(['TypeScript', 'Rust', 'CSS']);
  });

  it('ignores prose, data and unknown extensions', () => {
    // #given
    const files = [
      { path: 'README.md', lines: 999 },
      { path: 'data.json', lines: 999 },
      { path: 'Makefile', lines: 999 },
      { path: 'main.go', lines: 1 },
    ];

    // #then
    expect(topLanguages(files)).toEqual(['Go']);
  });

  it('breaks ties by name', () => {
    // #then
    expect(topLanguages([{ path: 'a.rb', lines: 5 }, { path: 'b.go', lines: 5 }])).toEqual(['Go', 'Ruby']);
  });
});

describe('languageOf', () => {
  it('maps known extensions and ignores the rest', () => {
    // #then
    expect(languageOf('src/a.ts')).toBe('TypeScript');
    expect(languageOf('main.RS')).toBe('Rust');
    expect(languageOf('README.md')).toBeNull();
    expect(languageOf('Makefile')).toBeNull();
  });
});

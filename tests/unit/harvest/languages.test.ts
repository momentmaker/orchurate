import { describe, expect, it } from 'vitest';
import { topLanguages } from '../../../harvest/languages';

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
    expect(topLanguages([{ path: 'a.rb', lines: 5 }, { path: 'b.go', lines: 5 }])).toEqual(['Go', 'Ruby']);
  });
});

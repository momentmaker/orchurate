import { describe, expect, it } from 'vitest';
import { buildFileTree, countNodes, foldTree, maxDepth } from '../../../harvest/file-tree';

const files = [
  { path: 'README.md', lines: 10 },
  { path: 'src/main.ts', lines: 100 },
  { path: 'src/lib/util.ts', lines: 50 },
  { path: 'a/b/c/d/e/deep.ts', lines: 7 },
  { path: 'a/b/c/d/also.ts', lines: 3 },
];

describe('buildFileTree', () => {
  const tree = buildFileTree('demo', files);

  it('sums lines into folders', () => {
    // #when
    const src = tree.children!.find((c) => c.name === 'src')!;

    // #then
    expect(tree.name).toBe('demo');
    expect(tree.lines).toBe(170);
    expect(src.lines).toBe(150);
  });

  it('records the file index on each leaf', () => {
    // #given
    const src = tree.children!.find((c) => c.name === 'src')!;

    // #when
    const main = src.children!.find((c) => c.name === 'main.ts')!;

    // #then
    expect(main.files).toEqual([1]);
    expect(main.children).toBeUndefined();
  });

  it('sorts children by name', () => {
    // #then
    expect(tree.children!.map((c) => c.name)).toEqual(['a', 'README.md', 'src'].sort((x, y) => x.localeCompare(y)));
  });
});

describe('foldTree', () => {
  const folded = foldTree(buildFileTree('demo', files), 4);

  it('limits depth to 4', () => {
    // #then
    expect(maxDepth(folded)).toBe(4);
  });

  it('turns the depth-4 folder into one leaf holding all its files', () => {
    // #when
    const d = folded.children!.find((c) => c.name === 'a')!.children![0].children![0].children![0];

    // #then
    expect(d.name).toBe('d');
    expect(d.children).toBeUndefined();
    expect(d.files!.sort()).toEqual([3, 4]);
    expect(d.lines).toBe(10);
  });

  it('keeps total lines', () => {
    // #then
    expect(folded.lines).toBe(170);
  });

  it('leaves shallow trees alone', () => {
    // #given
    const shallow = buildFileTree('s', [{ path: 'x.ts', lines: 1 }]);

    // #then
    expect(foldTree(shallow, 4)).toEqual(shallow);
  });

  it('counts nodes', () => {
    // #then
    expect(countNodes(buildFileTree('s', [{ path: 'x.ts', lines: 1 }, { path: 'y/z.ts', lines: 1 }]))).toBe(4);
  });
});

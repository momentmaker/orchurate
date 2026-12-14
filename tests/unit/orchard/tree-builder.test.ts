import { describe, expect, it } from 'vitest';
import { buildFileTree, countNodes, foldTree } from '../../../harvest/file-tree';
import { buildSeedling, buildTree, targetHeight, treeScale } from '../../../src/orchard/tree-builder';

const files = [
  { path: 'src/main.ts', lines: 400 },
  { path: 'src/lib/a.ts', lines: 200 },
  { path: 'src/lib/b.ts', lines: 100 },
  { path: 'docs/guide.md', lines: 80 },
  { path: 'README.md', lines: 20 },
];
const tree = foldTree(buildFileTree('demo', files));
const glyphFiles = [0, 1, 2, 3, 4, 0, 0, 1];

describe('treeScale', () => {
  it('clamps', () => {
    // #then
    expect(treeScale(0)).toBe(0.6);
    expect(treeScale(1600)).toBe(1);
    expect(treeScale(1e9)).toBe(3);
  });
});

describe('buildTree', () => {
  const built = buildTree(tree, glyphFiles, 'demo');

  it('is deterministic', () => {
    // #when
    const again = buildTree(tree, glyphFiles, 'demo');

    // #then
    expect(Array.from(again.glyphPositions)).toEqual(Array.from(built.glyphPositions));
    expect(Array.from(again.segments)).toEqual(Array.from(built.segments));
  });

  it('changes with the seed', () => {
    // #then
    expect(Array.from(buildTree(tree, glyphFiles, 'other').glyphPositions)).not.toEqual(Array.from(built.glyphPositions));
  });

  it('draws one segment per node, starting at the base', () => {
    // #then
    expect(built.segments.length).toBe(countNodes(tree) * 6);
    expect(Array.from(built.segments.slice(0, 3))).toEqual([0, 0, 0]);
  });

  it('places a twig for every file', () => {
    // #then
    expect([...built.twigs.keys()].sort()).toEqual([0, 1, 2, 3, 4]);
  });

  it('positions every glyph near its twig', () => {
    // #then
    expect(built.glyphPositions.length).toBe(glyphFiles.length * 3);

    glyphFiles.forEach((f, i) => {
      // #given
      const twig = built.twigs.get(f)!;

      // #when
      const distance = Math.hypot(
        built.glyphPositions[i * 3] - twig[0],
        built.glyphPositions[i * 3 + 1] - twig[1],
        built.glyphPositions[i * 3 + 2] - twig[2],
      );

      // #then
      expect(distance).toBeLessThan(6 * 0.6 * built.scale);
    });
  });

  it('fits the camera: height follows code size and stays within 11 units', () => {
    // #given
    const big = foldTree(buildFileTree('big', [{ path: 'src/a.ts', lines: 200_000 }, { path: 'src/b.ts', lines: 100_000 }]));

    // #then
    expect(built.height).toBeCloseTo(targetHeight(tree.lines), 5);
    expect(buildTree(big, [0, 1], 'big').height).toBeLessThanOrEqual(11.0001);
    expect(targetHeight(100)).toBeLessThan(targetHeight(10_000));
  });

  it('grows upward', () => {
    // #then
    expect(built.height).toBeGreaterThan(built.trunkTop[1]);
    expect(built.trunkTop).toEqual([0, 3 * built.scale, 0]);
  });

  it('lists the files under every branch segment', () => {
    // #then
    expect(built.segmentFiles).toHaveLength(built.segments.length / 6);
    expect([...built.segmentFiles[0]].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(built.segmentFiles.some((files) => files.length === 1)).toBe(true);
  });
});

describe('buildTree with a very large repository', () => {
  const PER_BRANCH = 150_000;
  const branch = (name: string, from: number) => ({
    name,
    lines: 10,
    files: Array.from({ length: PER_BRANCH }, (_, i) => from + i),
  });
  const huge = { name: 'huge', lines: 20, children: [branch('left', 0), branch('right', PER_BRANCH)] };

  it('collects every file under the trunk without overflowing the stack', () => {
    // #when
    const built = buildTree(huge, [0, PER_BRANCH], 'huge');

    // #then
    expect(built.segmentFiles[0]).toHaveLength(PER_BRANCH * 2);
    expect(built.twigs.size).toBe(PER_BRANCH * 2);
  });

  it('keeps each branch to its own files', () => {
    // #when
    const built = buildTree(huge, [0], 'huge');

    // #then
    expect(built.segmentFiles.slice(1).map((files) => files.length)).toEqual([PER_BRANCH, PER_BRANCH]);
  });
});

describe('buildTree with files on an internal node', () => {
  const mixed = {
    name: 'mixed',
    lines: 30,
    files: [0],
    children: [{ name: 'leaf', lines: 10, files: [1] }],
  };

  it('counts the internal node files under its segment and gives them a twig', () => {
    // #when
    const built = buildTree(mixed, [0, 1], 'mixed');

    // #then
    expect([...built.segmentFiles[0]].sort()).toEqual([0, 1]);
    expect(built.twigs.has(0)).toBe(true);
  });
});

describe('buildSeedling', () => {
  it('builds a small sprout from the name', () => {
    // #when
    const { built, chars } = buildSeedling('ehlo', 'ehlo');

    // #then
    expect(chars).toHaveLength(60);
    expect(new Set(chars)).toEqual(new Set(['e', 'h', 'l', 'o']));
    expect(built.glyphPositions.length).toBe(180);
    expect(built.height).toBeLessThan(2);
  });
});

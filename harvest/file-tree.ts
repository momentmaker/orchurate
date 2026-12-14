import { FOLD_DEPTH, type TreeNode } from '../src/lib/types';

interface MutableNode {
  name: string;
  lines: number;
  files?: number[];
  children?: Map<string, MutableNode>;
}

function freeze(node: MutableNode): TreeNode {
  if (!node.children) return { name: node.name, lines: node.lines, files: node.files };
  const children = [...node.children.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(freeze);
  return { name: node.name, lines: node.lines, children };
}

export function buildFileTree(rootName: string, files: { path: string; lines: number }[]): TreeNode {
  const root: MutableNode = { name: rootName, lines: 0, children: new Map() };
  files.forEach((file, index) => {
    const parts = file.path.split('/');
    let node = root;
    node.lines += file.lines;
    parts.forEach((part, depth) => {
      const isLeaf = depth === parts.length - 1;
      let next = node.children!.get(part);
      if (!next) {
        next = isLeaf ? { name: part, lines: 0, files: [] } : { name: part, lines: 0, children: new Map() };
        node.children!.set(part, next);
      }
      next.lines += file.lines;
      if (isLeaf) next.files!.push(index);
      node = next;
    });
  });
  return freeze(root);
}

function collectFiles(node: TreeNode): number[] {
  if (!node.children) return [...(node.files ?? [])];
  return node.children.flatMap(collectFiles);
}

export function foldTree(node: TreeNode, limit: number = FOLD_DEPTH, depth = 0): TreeNode {
  if (!node.children) return node;
  if (depth >= limit) return { name: node.name, lines: node.lines, files: collectFiles(node) };
  return { name: node.name, lines: node.lines, children: node.children.map((c) => foldTree(c, limit, depth + 1)) };
}

export function countNodes(node: TreeNode): number {
  return 1 + (node.children ?? []).reduce((n, c) => n + countNodes(c), 0);
}

export function maxDepth(node: TreeNode): number {
  if (!node.children || node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map(maxDepth));
}

export type Kind = 'extension' | 'app' | 'cli' | 'dataset' | 'site' | 'plugin';
export type Zone = 'grove' | 'vault';

export interface ProjectLink {
  label: string;
  url: string;
}

export interface ProjectEntry {
  id: string;
  name: string;
  repo?: string;
  url?: string;
  tagline: string;
  kind: Kind;
  zone: Zone;
  links: ProjectLink[];
}

/** A folder has `children`; a leaf has `files` (indices into the project's file list). */
export interface TreeNode {
  name: string;
  lines: number;
  files?: number[];
  children?: TreeNode[];
}

/** Parallel arrays: chars[i] came from file index file[i], 1-based line line[i]. */
export interface GlyphSet {
  chars: string[];
  file: number[];
  line: number[];
}

/** t: unix seconds, m: first line of message, a/d: lines added/deleted, f: touched file indices. */
export interface CommitRecord {
  t: number;
  m: string;
  a: number;
  d: number;
  f: number[];
}

export interface Totals {
  commits: number;
  added: number;
  deleted: number;
  years: Record<string, number>;
}

export interface Release {
  name: string;
  date: string;
  url: string;
}

export interface FirstCommit {
  t: number;
  m: string;
}

export interface Anomaly {
  char: string;
  projectId: string;
  message: string;
  date: string;
  glyphIndex: number;
}

export interface Seed {
  author: string;
  text: string;
  createdAt: string;
  golden: boolean;
}

export type ProjectStatus = 'grown' | 'seedling';

export interface OverviewProject {
  entry: ProjectEntry;
  status: ProjectStatus;
  tree: TreeNode | null;
  glyphs: GlyphSet;
  commits: CommitRecord[];
  totals: Totals;
  releases: Release[];
  license: string | null;
  languages: string[];
  firstCommit: FirstCommit | null;
  hasDetail: boolean;
}

export interface ProjectDetail {
  id: string;
  files: string[];
  glyphs: GlyphSet;
  commits: CommitRecord[];
  births?: number[];
}

export interface Overview {
  generatedAt: string;
  charset: string[];
  projects: OverviewProject[];
  anomaly: Anomaly | null;
  guestbook: Seed[];
}

export const OVERVIEW_COMMITS = 50;
export const DETAIL_COMMITS = 300;
export const FOLD_DEPTH = 4;

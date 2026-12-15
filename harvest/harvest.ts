import { lstat, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DETAIL_COMMITS, FOLD_DEPTH, OVERVIEW_COMMITS,
  type Overview, type OverviewProject, type ProjectDetail, type ProjectEntry, type Seed,
} from '../src/lib/types';
import { buildFileTree, foldTree } from './file-tree';
import { countLines, isBinary, isSkippedPath, looksGenerated } from './filters';
import type { GitRunner } from './git';
import { fetchFacts, type FetchFn } from './github';
import { findAnomaly } from './anomaly';
import { fetchComments, toSeeds } from './guestbook';
import { GIT_LOG_ARGS, parseGitLog } from './history';
import { NURSERY_MAX } from '../src/orchard/nursery';
import { MARKER_TEXT } from '../src/orchard/timeline';
import { WEATHER_TEXT } from '../src/orchard/weather';
import { topLanguages } from '../src/lib/languages';
import { detailSampleSize, overviewSubset, sampleGlyphs, type SourceFile } from './sample';

export interface HarvestDeps {
  git: GitRunner;
  fetchFn: FetchFn;
  token?: string;
  repoUrl: (repo: string) => string;
  now: () => Date;
  guestbook?: { repo: string; discussionNumber: number } | null;
}

export interface HarvestResult {
  overview: OverviewProject;
  detail: ProjectDetail | null;
  warnings: string[];
}

export function seedlingOverview(entry: ProjectEntry): OverviewProject {
  return {
    entry,
    status: 'seedling',
    tree: null,
    glyphs: { chars: [], file: [], line: [] },
    commits: [],
    totals: { commits: 0, added: 0, deleted: 0, years: {} },
    releases: [],
    license: null,
    languages: [],
    firstCommit: null,
    hasDetail: false,
  };
}

async function readRepo(repo: string, dir: string, deps: HarvestDeps): Promise<{ files: SourceFile[]; log: string }> {
  await deps.git(['clone', '--quiet', '--single-branch', deps.repoUrl(repo), dir]);
  const listed = (await deps.git(['ls-files', '-z'], dir)).split('\0').filter(Boolean).sort();
  const files: SourceFile[] = [];
  for (const path of listed) {
    if (isSkippedPath(path)) continue;
    const full = join(dir, path);
    if (!(await lstat(full)).isFile()) continue;
    const buf = await readFile(full);
    if (isBinary(buf)) continue;
    const content = buf.toString('utf8');
    const lines = countLines(content);
    if (lines === 0 || looksGenerated(content, lines)) continue;
    files.push({ path, lines, content });
  }
  if (files.length === 0) throw new Error('no source files after filtering');
  const log = await deps.git(GIT_LOG_ARGS, dir);
  return { files, log };
}

export async function harvestProject(entry: ProjectEntry, deps: HarvestDeps): Promise<HarvestResult> {
  if (!entry.repo) return { overview: seedlingOverview(entry), detail: null, warnings: [] };
  const repo = entry.repo;
  const warnings: string[] = [];
  const dir = await mkdtemp(join(tmpdir(), `harvest-${entry.id}-`));
  try {
    let read: { files: SourceFile[]; log: string };
    try {
      read = await readRepo(repo, join(dir, 'repo'), deps);
    } catch (err) {
      warnings.push(`${entry.id}: could not read ${repo} (${(err as Error).message}); shown as a seedling`);
      return { overview: seedlingOverview(entry), detail: null, warnings };
    }

    const facts = await fetchFacts(repo, deps.fetchFn, deps.token).catch((err: Error) => {
      warnings.push(`${entry.id}: GitHub API facts unavailable (${err.message})`);
      return { license: null, releases: [] };
    });

    const { files, log } = read;
    const pathIndex = new Map(files.map((f, i) => [f.path, i] as const));
    const totalLines = files.reduce((n, f) => n + f.lines, 0);
    const glyphs = sampleGlyphs(files, detailSampleSize(totalLines), repo);
    const { commits, totals, first, births } = parseGitLog(log, pathIndex, DETAIL_COMMITS);

    const detail: ProjectDetail = { id: entry.id, files: files.map((f) => f.path), glyphs, commits, births };
    const overview: OverviewProject = {
      entry,
      status: 'grown',
      tree: foldTree(buildFileTree(entry.name, files), FOLD_DEPTH),
      glyphs: overviewSubset(glyphs),
      commits: commits.slice(0, OVERVIEW_COMMITS),
      totals,
      releases: facts.releases,
      license: facts.license,
      languages: topLanguages(files),
      firstCommit: first,
      hasDetail: true,
    };
    return { overview, detail, warnings };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export function collectCharset(projects: OverviewProject[], details: ProjectDetail[], extraText: string[] = []): string[] {
  const set = new Set<string>(['@', '*', '·', '✦']);
  const addText = (text: string) => {
    for (const c of Array.from(text)) set.add(c);
  };
  for (const p of projects) {
    p.glyphs.chars.forEach((c) => set.add(c));
    p.commits.forEach((c) => addText(c.m));
    addText(p.entry.name);
  }
  for (const d of details) {
    d.glyphs.chars.forEach((c) => set.add(c));
    d.commits.forEach((c) => addText(c.m));
  }
  extraText.forEach(addText);
  addText(MARKER_TEXT);
  addText(WEATHER_TEXT);
  return [...set].filter((c) => !/\s/.test(c)).sort();
}

export async function harvestAll(
  entries: ProjectEntry[],
  deps: HarvestDeps,
): Promise<{ overview: Overview; details: ProjectDetail[]; warnings: string[] }> {
  const projects: OverviewProject[] = [];
  const details: ProjectDetail[] = [];
  const warnings: string[] = [];
  for (const entry of entries) {
    const result = await harvestProject(entry, deps);
    projects.push(result.overview);
    if (result.detail) details.push(result.detail);
    warnings.push(...result.warnings);
  }
  const anomaly = findAnomaly(projects);
  let guestbook: Seed[] = [];
  if (deps.guestbook) {
    try {
      const comments = await fetchComments(deps.guestbook.repo, deps.guestbook.discussionNumber, deps.fetchFn, deps.token);
      guestbook = toSeeds(comments, anomaly?.char ?? null).slice(0, NURSERY_MAX);
    } catch (err) {
      warnings.push(`guestbook: comments unavailable (${(err as Error).message})`);
    }
  }
  const extraText = [...(anomaly ? [anomaly.char] : []), ...guestbook.flatMap((s) => [s.text, s.author])];
  return {
    overview: {
      generatedAt: deps.now().toISOString(),
      charset: collectCharset(projects, details, extraText),
      projects,
      anomaly,
      guestbook,
    },
    details,
    warnings,
  };
}

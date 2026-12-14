import { parse } from 'yaml';
import type { Kind, ProjectEntry, ProjectLink, Zone } from '../src/lib/types';
import { CLEARING_HASH } from '../src/orchard/walk';

export const KINDS: readonly Kind[] = ['extension', 'app', 'cli', 'dataset', 'site', 'plugin'];
export const ZONES: readonly Zone[] = ['grove', 'vault'];

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

export class ProjectListError extends Error {
  constructor(public readonly problems: string[]) {
    super(`projects.yaml has ${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
    this.name = 'ProjectListError';
  }
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function readLinks(raw: unknown, label: string, problems: string[]): ProjectLink[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    problems.push(`${label}: links must be a list`);
    return [];
  }
  const links: ProjectLink[] = [];
  raw.forEach((item, j) => {
    const link = item as Record<string, unknown> | null;
    if (!link || typeof link.label !== 'string' || !isHttpUrl(link.url)) {
      problems.push(`${label}: links[${j}] needs a label and an http(s) url`);
    } else {
      links.push({ label: link.label, url: link.url });
    }
  });
  return links;
}

export function parseProjects(yamlText: string): ProjectEntry[] {
  let raw: unknown;
  try {
    raw = parse(yamlText);
  } catch (err) {
    throw new ProjectListError([`not valid YAML: ${(err as Error).message}`]);
  }
  const list = (raw as { projects?: unknown } | null)?.projects;
  if (!Array.isArray(list)) throw new ProjectListError(['expected a top-level "projects:" list']);

  const problems: string[] = [];
  const seen = new Set<string>();
  const entries: ProjectEntry[] = [];

  list.forEach((item, i) => {
    if (!item || typeof item !== 'object') {
      problems.push(`entry ${i + 1}: must be a mapping`);
      return;
    }
    const r = item as Record<string, unknown>;
    const label = typeof r.id === 'string' ? `"${r.id}"` : `entry ${i + 1}`;

    for (const key of ['id', 'name', 'tagline', 'kind', 'zone']) {
      if (typeof r[key] !== 'string' || (r[key] as string).trim() === '') {
        problems.push(`${label}: missing required field "${key}"`);
      }
    }
    if (typeof r.id === 'string') {
      if (!ID_RE.test(r.id)) problems.push(`${label}: id must be lowercase letters, digits and dashes`);
      if (r.id === CLEARING_HASH) problems.push(`${label}: id "${CLEARING_HASH}" is reserved for the clearing link (/#${CLEARING_HASH}); pick another id`);
      if (seen.has(r.id)) problems.push(`${label}: duplicate id`);
      seen.add(r.id);
    }
    if (typeof r.kind === 'string' && !KINDS.includes(r.kind as Kind)) {
      problems.push(`${label}: unknown kind "${r.kind}" (expected one of ${KINDS.join(', ')})`);
    }
    if (typeof r.zone === 'string' && !ZONES.includes(r.zone as Zone)) {
      problems.push(`${label}: unknown zone "${r.zone}" (expected grove or vault)`);
    }
    if (r.repo !== undefined && (typeof r.repo !== 'string' || !REPO_RE.test(r.repo))) {
      problems.push(`${label}: repo must look like owner/name`);
    }
    if (r.url !== undefined && !isHttpUrl(r.url)) problems.push(`${label}: url must be an http(s) URL`);
    if (r.repo !== undefined && r.url === undefined) problems.push(`${label}: url is required when repo is set`);

    entries.push({
      id: r.id as string,
      name: r.name as string,
      repo: r.repo as string | undefined,
      url: r.url as string | undefined,
      tagline: r.tagline as string,
      kind: r.kind as Kind,
      zone: r.zone as Zone,
      links: readLinks(r.links, label, problems),
    });
  });

  if (problems.length > 0) throw new ProjectListError(problems);
  return entries;
}

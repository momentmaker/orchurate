import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseProjects, ProjectListError } from '../../../harvest/projects';

const valid = `
projects:
  - id: kept
    name: kept
    repo: momentmaker/kept
    url: https://ypuf.com/
    tagline: A calm new tab that tidies itself.
    kind: extension
    zone: grove
    links:
      - label: Add to Chrome
        url: https://chromewebstore.google.com/
  - id: ehlo
    name: ehlo
    tagline: Germinating.
    kind: extension
    zone: grove
`;

function problemsOf(yamlText: string): string[] {
  try {
    parseProjects(yamlText);
  } catch (err) {
    if (err instanceof ProjectListError) return err.problems;
    throw err;
  }
  return [];
}

function entry(fields: Record<string, string>): string {
  const lines = Object.entries(fields).map(([k, v]) => `    ${k}: ${v}`);
  return `projects:\n  - ${lines.join('\n').trimStart()}\n`;
}

const base = {
  id: 'p',
  name: 'P',
  repo: 'o/p',
  url: 'https://p.example/',
  tagline: 'T',
  kind: 'app',
  zone: 'grove',
};

describe('parseProjects', () => {
  it('parses a valid list, defaulting links to []', () => {
    // #when
    const projects = parseProjects(valid);

    // #then
    expect(projects.map((p) => p.id)).toEqual(['kept', 'ehlo']);
    expect(projects[0].links).toEqual([{ label: 'Add to Chrome', url: 'https://chromewebstore.google.com/' }]);
    expect(projects[1].links).toEqual([]);
    expect(projects[1].url).toBeUndefined();
  });

  it('rejects a missing required field', () => {
    // #given
    const { name: _omit, ...rest } = base;

    // #then
    expect(problemsOf(entry(rest))).toContain('"p": missing required field "name"');
  });

  it('rejects a duplicate id', () => {
    // #given
    const yamlText = `projects:\n${[1, 2]
      .map(() => `  - id: p\n    name: P\n    tagline: T\n    kind: app\n    zone: grove\n`)
      .join('')}`;

    // #then
    expect(problemsOf(yamlText)).toContain('"p": duplicate id');
  });

  it('rejects the id clearing, which the walk reserves for its last station', () => {
    // #then
    expect(problemsOf(entry({ ...base, id: 'clearing' }))).toContain(
      '"clearing": id "clearing" is reserved for the clearing link (/#clearing); pick another id',
    );
  });

  it('rejects an unknown kind', () => {
    // #then
    expect(problemsOf(entry({ ...base, kind: 'game' }))[0]).toMatch(/unknown kind "game"/);
  });

  it('rejects an unknown zone', () => {
    // #then
    expect(problemsOf(entry({ ...base, zone: 'forest' }))[0]).toMatch(/unknown zone "forest"/);
  });

  it('rejects a malformed repo', () => {
    // #then
    expect(problemsOf(entry({ ...base, repo: 'not a repo' }))).toContain('"p": repo must look like owner/name');
  });

  it('rejects a malformed url', () => {
    // #then
    expect(problemsOf(entry({ ...base, url: 'ftp://p' }))).toContain('"p": url must be an http(s) URL');
  });

  it('requires url when repo is set', () => {
    // #given
    const { url: _omit, ...rest } = base;

    // #then
    expect(problemsOf(entry(rest))).toContain('"p": url is required when repo is set');
  });

  it('reports every problem at once', () => {
    // #then
    expect(problemsOf(entry({ ...base, kind: 'game', zone: 'forest' }))).toHaveLength(2);
  });

  it('rejects a file without a projects list', () => {
    // #then
    expect(problemsOf('hello: world')).toEqual(['expected a top-level "projects:" list']);
  });

  it('accepts the real projects.yaml', () => {
    // #then
    expect(() => parseProjects(readFileSync('projects.yaml', 'utf8'))).not.toThrow();
  });
});

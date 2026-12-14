import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Workflow {
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, { permissions?: Record<string, string>; 'timeout-minutes'?: number }>;
}

const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as Workflow;

describe('deploy workflow', () => {
  it('grants only read access at workflow level', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
  });

  it('gives Pages and OIDC write access to the deploy job only', () => {
    expect(workflow.jobs.deploy.permissions).toEqual({ pages: 'write', 'id-token': 'write' });
    expect(workflow.jobs.build.permissions).toEqual({ contents: 'read', discussions: 'read' });
  });

  it('rebuilds when guestbook comments change', () => {
    expect(workflow.on.discussion_comment).toEqual({ types: ['created', 'edited', 'deleted'] });
  });

  it('bounds how long each job can run', () => {
    expect(workflow.jobs.build['timeout-minutes']).toBeLessThanOrEqual(30);
    expect(workflow.jobs.deploy['timeout-minutes']).toBeLessThanOrEqual(10);
  });
});

import { describe, expect, it } from 'vitest';
import type { OverviewProject } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { findAnomaly, firstVisibleChar } from '../../../harvest/anomaly';

function project(id: string, first: { t: number; m: string } | null, glyphs = 10): OverviewProject {
  const base = seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone: 'grove', links: [] });
  return {
    ...base,
    status: 'grown',
    firstCommit: first,
    glyphs: { chars: Array(glyphs).fill('a'), file: Array(glyphs).fill(0), line: Array(glyphs).fill(1) },
  };
}

describe('firstVisibleChar', () => {
  it('skips whitespace and keeps whole code points', () => {
    // #then
    expect(firstVisibleChar('  init')).toBe('i');
    expect(firstVisibleChar('🌱 first')).toBe('🌱');
    expect(firstVisibleChar('   ')).toBeNull();
  });
});

describe('findAnomaly', () => {
  it('picks the earliest first commit across projects', () => {
    // #given
    const projects = [project('late', { t: 200, m: 'later' }), project('early', { t: 100, m: 'Initial commit' })];

    // #when
    const anomaly = findAnomaly(projects);

    // #then
    expect(anomaly).toMatchObject({ char: 'I', projectId: 'early', message: 'Initial commit', date: new Date(100_000).toISOString() });
    expect(anomaly!.glyphIndex).toBeGreaterThanOrEqual(0);
    expect(anomaly!.glyphIndex).toBeLessThan(10);
  });

  it('is deterministic', () => {
    // #given
    const projects = [project('early', { t: 100, m: 'x' })];

    // #then
    expect(findAnomaly(projects)).toEqual(findAnomaly(projects));
  });

  it('keeps characters the font cannot draw', () => {
    // #then
    expect(findAnomaly([project('p', { t: 1, m: '你好' })])!.char).toBe('你');
  });

  it('skips empty messages, seedlings and projects without glyphs', () => {
    // #given
    const projects = [project('blank', { t: 1, m: '   ' }), project('none', null), project('bare', { t: 2, m: 'go' }, 0)];

    // #then
    expect(findAnomaly(projects)).toBeNull();
  });

  it('breaks ties by list order', () => {
    // #then
    expect(findAnomaly([project('a', { t: 5, m: 'a' }), project('b', { t: 5, m: 'b' })])!.projectId).toBe('a');
  });
});

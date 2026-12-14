import { describe, expect, it } from 'vitest';
import { seedlingOverview } from '../../../harvest/harvest';
import type { CommitRecord, OverviewProject, Zone } from '../../../src/lib/types';
import { isFresh, lastTended, MARKER_TEXT, markersFor, markerPositions, monthLabel, TODAY_MARKER } from '../../../src/orchard/timeline';

const DAY = 86_400;
const NOW = new Date('2026-12-14T12:00:00Z');
const nowSec = NOW.getTime() / 1000;
const commit = (t: number): CommitRecord => ({ t, m: 'm', a: 1, d: 0, f: [] });
const project = (id: string, zone: Zone, planted: number | null, commitTimes: number[] = []): OverviewProject => ({
  ...seedlingOverview({ id, name: id, tagline: 't', kind: 'app', zone, links: [] }),
  firstCommit: planted === null ? null : { t: planted, m: 'init' },
  commits: commitTimes.map(commit),
});

describe('monthLabel', () => {
  it('names the UTC month and year', () => {
    // #then
    expect(monthLabel(Date.UTC(2026, 5, 2) / 1000)).toBe('Jun 2026');
  });
});

describe('markersFor', () => {
  it('marks a tree only when its planting month differs from the previous tree', () => {
    // #given
    const projects = [
      project('a', 'grove', Date.UTC(2026, 1, 26) / 1000),
      project('b', 'grove', Date.UTC(2026, 5, 2) / 1000),
      project('c', 'grove', Date.UTC(2026, 5, 8) / 1000),
      project('d', 'grove', null),
    ];

    // #when
    const markers = markersFor([0, 1, 2, 3], projects);

    // #then
    expect(markers).toEqual([{ projectIndex: 0, label: '· Feb 2026 ·' }, { projectIndex: 1, label: '· Jun 2026 ·' }]);
  });

  it('leaves the seed vault out of the timeline', () => {
    // #when
    const markers = markersFor([0], [project('v', 'vault', Date.UTC(2025, 9, 9) / 1000)]);

    // #then
    expect(markers).toEqual([]);
  });

  it('lists every character the markers draw', () => {
    // #given
    const text = ['· Sep 2025 ·', TODAY_MARKER].join('');

    // #then
    for (const c of Array.from(text)) expect(MARKER_TEXT).toContain(c);
  });
});

describe('lastTended', () => {
  it('reads today, yesterday, days, weeks, months and years', () => {
    // #given
    const at = (daysAgo: number) => lastTended(project('p', 'grove', 1, [nowSec - daysAgo * DAY]), NOW);

    // #then
    expect([at(0.2), at(1.2), at(5), at(20), at(70), at(800)]).toEqual([
      'today', 'yesterday', '5 days ago', '2 weeks ago', '2 months ago', '2 years ago',
    ]);
  });

  it.each([
    [35, '5 weeks ago'],
    [400, '1 year ago'],
    [725, '1 year ago'],
    [800, '2 years ago'],
  ])('reads %i days with the right singular or plural', (daysAgo, expected) => {
    // #given
    const project_ = project('p', 'grove', 1, [nowSec - daysAgo * DAY]);

    // #then
    expect(lastTended(project_, NOW)).toBe(expected);
  });

  it('says germinating when there are no commits', () => {
    // #then
    expect(lastTended(project('p', 'grove', null), NOW)).toBe('germinating');
  });

  it('uses the newest commit whatever the order', () => {
    // #then
    expect(lastTended(project('p', 'grove', 1, [nowSec - 40 * DAY, nowSec - 2 * DAY]), NOW)).toBe('2 days ago');
  });
});

describe('isFresh', () => {
  it('is fresh within seven days of a commit', () => {
    // #then
    expect(isFresh(project('p', 'grove', 1, [nowSec - 6 * DAY]), NOW)).toBe(true);
    expect(isFresh(project('p', 'grove', 1, [nowSec - 8 * DAY]), NOW)).toBe(false);
    expect(isFresh(project('p', 'grove', null), NOW)).toBe(false);
  });

  it('counts a commit dated in the future as fresh, the way lastTended reads it as today', () => {
    // #given
    const future = project('p', 'grove', 1, [nowSec + 30 * DAY]);

    // #then
    expect(isFresh(future, NOW)).toBe(true);
    expect(lastTended(future, NOW)).toBe('today');
  });
});

describe('markerPositions', () => {
  it('centers the characters on the point, spaced along the right vector', () => {
    // #when
    const points = markerPositions('abc', { x: 10, z: 5 }, { x: 1, z: 0 }, 0.5);

    // #then
    expect(points).toEqual([{ x: 9.5, z: 5 }, { x: 10, z: 5 }, { x: 10.5, z: 5 }]);
  });
});

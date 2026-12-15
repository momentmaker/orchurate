import { describe, expect, it } from 'vitest';
import { walkOrder } from '../../../src/orchard/spiral';
import { blockMarkdown } from '../../../src/profile/block';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

const orchard = () =>
  fixtureOverview([
    fixtureProject('kept', { firstCommit: { t: 30, m: 'x' }, tagline: 'Tabs & "quotes" <tidy>' }),
    fixtureProject('ehlo', { firstCommit: { t: 10, m: 'x' } }),
    fixtureProject('vaulted', { zone: 'vault', firstCommit: { t: 20, m: 'x' } }),
  ]);

describe('blockMarkdown', () => {
  it('starts with the weekly line and lays the tiles out in walk order, two per row', () => {
    // #given
    const input = fixtureInput(orchard());

    // #when
    const md = blockMarkdown(input);

    // #then
    const ids = [...md.matchAll(/tree-([\w-]+)-day\.svg/g)].map((m) => m[1]);
    expect(md.split('\n')[0]).toMatch(/^\*\*This week in the orchard:\*\*/);
    expect(ids).toEqual(walkOrder(input.overview.projects).map((i) => input.overview.projects[i].entry.id));
    expect(md.match(/<tr>/g)).toHaveLength(2);
  });

  it('links and draws only from orchurate.com, with a dark-mode source for every tile', () => {
    // #when
    const md = blockMarkdown(fixtureInput(orchard()));

    // #then
    const urls = [...md.matchAll(/(?:href|src|srcset)="([^"]*)"/g)].map((m) => m[1]);
    expect(urls.every((u) => u.startsWith('https://orchurate.com/'))).toBe(true);
    expect(md.match(/prefers-color-scheme: dark/g)).toHaveLength(3);
    expect(md).toContain('href="https://orchurate.com/p/kept/"');
  });

  it('escapes alt text', () => {
    // #then
    expect(blockMarkdown(fixtureInput(orchard()))).toContain('alt="kept: Tabs &amp; &quot;quotes&quot; &lt;tidy&gt;"');
  });
});

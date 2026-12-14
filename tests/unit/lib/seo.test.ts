import { describe, expect, it } from 'vitest';
import type { Overview, OverviewProject, ProjectEntry } from '../../../src/lib/types';
import { seedlingOverview } from '../../../harvest/harvest';
import { llmsTxt } from '../../../src/lib/llms';
import {
  buildStamp, homeJsonLd, homeMeta, jsonLdScript, ogImageUrl, projectJsonLd, projectMeta, projectTitle, SITE_DESCRIPTION, SITE_TITLE,
} from '../../../src/lib/seo';
import { robotsTxt, sitemapXml } from '../../../src/lib/sitemap';

const entry = (over: Partial<ProjectEntry>): ProjectEntry => ({
  id: 'kept', name: 'kept', repo: 'momentmaker/kept', url: 'https://kept.orchurate.com', tagline: 'A calm new tab.', kind: 'extension', zone: 'grove', links: [], ...over,
});
const grown = (e: ProjectEntry): OverviewProject => ({ ...seedlingOverview(e), status: 'grown', languages: ['JavaScript'], license: 'MIT' });

const kept = grown(entry({}));
const vault = grown(entry({ id: 'cep', name: 'cep', repo: 'EveryInc/cep', url: 'https://github.com/EveryInc/cep', kind: 'plugin', zone: 'vault' }));
const ehlo = seedlingOverview(entry({ id: 'ehlo', name: 'ehlo', repo: undefined, url: undefined, tagline: 'Germinating.' }));
const overview: Overview = { generatedAt: '2026-12-13T05:06:07.000Z', charset: [], projects: [kept, ehlo, vault], anomaly: null, guestbook: [] };

describe('page meta', () => {
  it('describes the home page', () => {
    // #then
    expect(homeMeta(overview)).toEqual({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      canonical: 'https://orchurate.com/',
      ogImage: 'https://orchurate.com/og/home.png?v=202612130506',
      ogImageAlt: 'The orchurate orchard: trees grown from open source code',
    });
  });

  it('describes a project page', () => {
    // #then
    expect(projectMeta(kept, overview)).toEqual({
      title: 'kept — A calm new tab. · orchurate',
      description: 'A calm new tab.',
      canonical: 'https://orchurate.com/p/kept/',
      ogImage: 'https://orchurate.com/og/kept.png?v=202612130506',
      ogImageAlt: 'kept, grown as a tree from its own code',
    });
    expect(projectTitle(kept.entry)).toBe('kept — A calm new tab. · orchurate');
    expect(buildStamp('2026-12-13T05:06:07.000Z')).toBe('202612130506');
    expect(ogImageUrl('home', 'x')).toBe('https://orchurate.com/og/home.png?v=x');
  });
});

describe('JSON-LD', () => {
  it('lists every project on the home page', () => {
    // #when
    const graph = homeJsonLd(overview)['@graph'] as Array<Record<string, unknown>>;

    // #then
    expect(graph.map((n) => n['@type'])).toEqual(['WebSite', 'Person', 'ItemList']);
    const items = graph[2].itemListElement as Array<Record<string, unknown>>;
    expect(items.map((i) => i.url)).toEqual(['https://orchurate.com/p/kept/', 'https://orchurate.com/p/ehlo/', 'https://orchurate.com/p/cep/']);
  });

  it('types an extension as source code and a browser application', () => {
    // #then
    expect(projectJsonLd(kept)).toMatchObject({
      '@type': ['SoftwareSourceCode', 'SoftwareApplication'],
      applicationCategory: 'BrowserApplication',
      codeRepository: 'https://github.com/momentmaker/kept',
      programmingLanguage: ['JavaScript'],
      license: 'https://spdx.org/licenses/MIT.html',
      url: 'https://kept.orchurate.com',
      author: { '@type': 'Person', name: 'momentmaker' },
    });
  });

  it('credits vault projects to their owner', () => {
    // #then
    expect(projectJsonLd(vault)).toMatchObject({ '@type': 'SoftwareSourceCode', author: { '@type': 'Organization', name: 'EveryInc' } });
  });

  it('describes a seedling without a repository', () => {
    // #when
    const ld = projectJsonLd(ehlo);

    // #then
    expect(ld['@type']).toBe('SoftwareApplication');
    expect(ld.codeRepository).toBeUndefined();
    expect(ld.url).toBe('https://orchurate.com/p/ehlo/');
  });

  it('cannot break out of its script tag', () => {
    // #given
    const evil = grown(entry({ tagline: '</script><script>alert(1)</script>' }));

    // #then
    expect(jsonLdScript(projectJsonLd(evil))).not.toContain('</script>');
    expect(JSON.parse(jsonLdScript(projectJsonLd(evil))).description).toBe('</script><script>alert(1)</script>');
  });
});

describe('sitemap and robots', () => {
  it('lists the home page and every project page, nothing hidden', () => {
    // #when
    const xml = sitemapXml(overview);

    // #then
    expect(xml).toContain('<loc>https://orchurate.com/</loc>');
    expect(xml).toContain('<loc>https://orchurate.com/p/ehlo/</loc>');
    expect(xml).toContain('<lastmod>2026-12-13</lastmod>');
    expect(xml).not.toContain('/anomaly/');
    expect(xml).not.toContain('/capture/');
  });

  it('allows everything and points to the sitemap', () => {
    // #then
    expect(robotsTxt()).toBe('User-agent: *\nAllow: /\n\nSitemap: https://orchurate.com/sitemap.xml\n');
  });
});

describe('llms.txt', () => {
  it('summarizes the site and lists projects with links', () => {
    // #when
    const text = llmsTxt(overview);

    // #then
    expect(text.startsWith('# orchurate\n\n> ')).toBe(true);
    expect(text).toContain('- [kept](https://orchurate.com/p/kept/): A calm new tab. Site: https://kept.orchurate.com. Code: https://github.com/momentmaker/kept');
    expect(text).toContain('- [ehlo](https://orchurate.com/p/ehlo/): Germinating. Coming soon.');
    expect(text.indexOf('## Seed vault')).toBeLessThan(text.indexOf('[cep]'));
    expect(text).not.toContain('/anomaly/');
  });

  it('leaves out the seed vault heading when there is no vault', () => {
    // #given
    const groveOnly = { ...overview, projects: overview.projects.filter((p) => p.entry.zone === 'grove') };

    // #when
    const text = llmsTxt(groveOnly);

    // #then
    expect(text).not.toContain('## Seed vault');
  });
});

import type { Overview, OverviewProject, ProjectEntry } from './types';

export const SITE_URL = 'https://orchurate.com';
export const SITE_TITLE = 'orchurate — open source, grown in public';
export const SITE_DESCRIPTION =
  "An orchard of open source projects by momentmaker. Every tree is grown from its project's real code; every pulse is a real commit.";
export const WHAT_IS =
  "orchurate is momentmaker's open source home. Each project appears as a tree grown from its own repository: the branches follow its folders and files, the glowing characters are sampled from its real code, and the amber pulses rising up the trunks are real commits. Every project links to its live site and its source on GitHub.";
export const GITHUB_PROFILE = 'https://github.com/momentmaker';

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogImageAlt: string;
  robots?: 'noindex';
}

export function projectPath(id: string): string {
  return `/p/${id}/`;
}

export function projectUrl(id: string): string {
  return `${SITE_URL}${projectPath(id)}`;
}

export function projectTitle(entry: ProjectEntry): string {
  return `${entry.name} — ${entry.tagline} · orchurate`;
}

export function buildStamp(generatedAt: string): string {
  return generatedAt.replace(/[^0-9]/g, '').slice(0, 12);
}

export function ogImageUrl(id: string, stamp: string): string {
  return `${SITE_URL}/og/${id}.png?v=${stamp}`;
}

export function homeMeta(o: Overview): PageMeta {
  return {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    canonical: `${SITE_URL}/`,
    ogImage: ogImageUrl('home', buildStamp(o.generatedAt)),
    ogImageAlt: 'The orchurate orchard: trees grown from open source code',
  };
}

export function projectMeta(p: OverviewProject, o: Overview): PageMeta {
  return {
    title: projectTitle(p.entry),
    description: p.entry.tagline,
    canonical: projectUrl(p.entry.id),
    ogImage: ogImageUrl(p.entry.id, buildStamp(o.generatedAt)),
    ogImageAlt: `${p.entry.name}, grown as a tree from its own code`,
  };
}

const PERSON = { '@type': 'Person', name: 'momentmaker', url: GITHUB_PROFILE, sameAs: [GITHUB_PROFILE] };

export function homeJsonLd(o: Overview): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'orchurate', url: `${SITE_URL}/`, description: SITE_DESCRIPTION },
      PERSON,
      {
        '@type': 'ItemList',
        itemListElement: o.projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: projectUrl(p.entry.id), name: p.entry.name })),
      },
    ],
  };
}

export function projectJsonLd(p: OverviewProject): Record<string, unknown> {
  const { entry } = p;
  const isApp = entry.kind === 'extension' || entry.kind === 'app' || entry.kind === 'site';
  const type = !entry.repo ? 'SoftwareApplication' : isApp ? ['SoftwareSourceCode', 'SoftwareApplication'] : 'SoftwareSourceCode';
  const owner = entry.repo?.split('/')[0];
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': type,
    name: entry.name,
    description: entry.tagline,
    url: entry.url ?? projectUrl(entry.id),
    mainEntityOfPage: projectUrl(entry.id),
    author: entry.zone === 'vault' && owner ? { '@type': 'Organization', name: owner, url: `https://github.com/${owner}` } : PERSON,
  };
  if (entry.repo) ld.codeRepository = `https://github.com/${entry.repo}`;
  if (p.languages.length) ld.programmingLanguage = p.languages;
  if (p.license) ld.license = `https://spdx.org/licenses/${p.license}.html`;
  if (type !== 'SoftwareSourceCode') ld.applicationCategory = entry.kind === 'extension' ? 'BrowserApplication' : 'WebApplication';
  return ld;
}

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

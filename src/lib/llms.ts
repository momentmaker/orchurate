import { projectUrl, SITE_DESCRIPTION, WHAT_IS } from './seo';
import type { Overview, OverviewProject } from './types';

function line(p: OverviewProject): string {
  const { entry } = p;
  const parts = [`- [${entry.name}](${projectUrl(entry.id)}): ${entry.tagline}`];
  if (entry.url) parts.push(`Site: ${entry.url}.`);
  if (entry.repo) parts.push(`Code: https://github.com/${entry.repo}`);
  if (!entry.url && !entry.repo) parts.push('Coming soon.');
  return parts.join(' ');
}

export function llmsTxt(o: Overview): string {
  const grove = o.projects.filter((p) => p.entry.zone === 'grove').map(line);
  const vault = o.projects.filter((p) => p.entry.zone === 'vault').map(line);
  return [
    '# orchurate',
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    WHAT_IS,
    '',
    '## Projects',
    '',
    ...grove,
    '',
    '## Seed vault',
    '',
    'Open source projects by others that share our vibe.',
    '',
    ...vault,
    '',
  ].join('\n');
}

import { projectUrl, SITE_URL } from './seo';
import type { Overview } from './types';

export function sitemapXml(o: Overview): string {
  const lastmod = o.generatedAt.slice(0, 10);
  const urls = [`${SITE_URL}/`, ...o.projects.map((p) => projectUrl(p.entry.id))];
  const body = urls.map((loc) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

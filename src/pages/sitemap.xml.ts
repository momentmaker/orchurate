import type { APIRoute } from 'astro';
import { loadOverview } from '../lib/site-data';
import { sitemapXml } from '../lib/sitemap';

export const GET: APIRoute = () => new Response(sitemapXml(loadOverview()), { headers: { 'Content-Type': 'application/xml' } });

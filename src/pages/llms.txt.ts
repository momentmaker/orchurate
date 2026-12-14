import type { APIRoute } from 'astro';
import { llmsTxt } from '../lib/llms';
import { loadOverview } from '../lib/site-data';

export const GET: APIRoute = () => new Response(llmsTxt(loadOverview()), { headers: { 'Content-Type': 'text/plain' } });

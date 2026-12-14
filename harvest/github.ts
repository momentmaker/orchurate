import type { Release } from '../src/lib/types';

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const RELEASES = 12;

interface ApiRelease {
  name: string | null;
  tag_name: string;
  published_at: string | null;
  html_url: string;
  draft: boolean;
}

export async function fetchFacts(
  repo: string,
  fetchFn: FetchFn,
  token?: string,
): Promise<{ license: string | null; releases: Release[] }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'orchurate-harvest',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const [repoRes, relRes] = await Promise.all([
    fetchFn(`https://api.github.com/repos/${repo}`, { headers }),
    fetchFn(`https://api.github.com/repos/${repo}/releases?per_page=${RELEASES}`, { headers }),
  ]);
  for (const res of [repoRes, relRes]) {
    if (!res.ok) throw new Error(`GitHub API ${res.status} for ${repo}`);
  }

  const repoBody = (await repoRes.json()) as { license?: { spdx_id?: string } | null };
  const spdx = repoBody.license?.spdx_id;
  const releases = ((await relRes.json()) as ApiRelease[])
    .filter((r) => !r.draft && r.published_at)
    .slice(0, RELEASES)
    .map((r) => ({ name: r.name || r.tag_name, date: r.published_at as string, url: r.html_url }));

  return { license: spdx && spdx !== 'NOASSERTION' ? spdx : null, releases };
}

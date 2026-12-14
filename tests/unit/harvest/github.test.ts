import { describe, expect, it } from 'vitest';
import { fetchFacts, type FetchFn } from '../../../harvest/github';

function fakeFetch(routes: Record<string, { status: number; body: unknown }>, seen: RequestInit[] = []): FetchFn {
  return async (url, init) => {
    seen.push(init ?? {});
    const route = routes[url];
    if (!route) return new Response('not found', { status: 404 });
    return new Response(JSON.stringify(route.body), { status: route.status });
  };
}

const repoUrl = 'https://api.github.com/repos/o/p';
const relUrl = 'https://api.github.com/repos/o/p/releases?per_page=12';

describe('fetchFacts', () => {
  it('maps license and non-draft releases', async () => {
    // #given
    const fetchFn = fakeFetch({
      [repoUrl]: { status: 200, body: { license: { spdx_id: 'MIT' } } },
      [relUrl]: {
        status: 200,
        body: [
          { name: '', tag_name: 'v2.0.0', published_at: '2026-12-01T00:00:00Z', html_url: 'https://g/2', draft: false },
          { name: 'Draft', tag_name: 'v3', published_at: null, html_url: 'https://g/3', draft: true },
          { name: 'First', tag_name: 'v1', published_at: '2026-06-01T00:00:00Z', html_url: 'https://g/1', draft: false },
        ],
      },
    });

    // #when
    const facts = await fetchFacts('o/p', fetchFn);

    // #then
    expect(facts).toEqual({
      license: 'MIT',
      releases: [
        { name: 'v2.0.0', date: '2026-12-01T00:00:00Z', url: 'https://g/2' },
        { name: 'First', date: '2026-06-01T00:00:00Z', url: 'https://g/1' },
      ],
    });
  });

  it('treats NOASSERTION licenses as null', async () => {
    // #given
    const fetchFn = fakeFetch({
      [repoUrl]: { status: 200, body: { license: { spdx_id: 'NOASSERTION' } } },
      [relUrl]: { status: 200, body: [] },
    });

    // #then
    expect((await fetchFacts('o/p', fetchFn)).license).toBeNull();
  });

  it('sends the token when given', async () => {
    // #given
    const seen: RequestInit[] = [];
    const fetchFn = fakeFetch({ [repoUrl]: { status: 200, body: {} }, [relUrl]: { status: 200, body: [] } }, seen);

    // #when
    await fetchFacts('o/p', fetchFn, 'secret');

    // #then
    expect((seen[0].headers as Record<string, string>).Authorization).toBe('Bearer secret');
  });

  it('throws on a failed response', async () => {
    // #given
    const fetchFn = fakeFetch({ [repoUrl]: { status: 403, body: {} }, [relUrl]: { status: 200, body: [] } });

    // #then
    await expect(fetchFacts('o/p', fetchFn)).rejects.toThrow('GitHub API 403 for o/p');
  });
});

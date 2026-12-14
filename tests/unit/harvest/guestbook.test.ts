import { describe, expect, it } from 'vitest';
import type { FetchFn } from '../../../harvest/github';
import { fetchComments, SEED_TEXT_MAX, toSeeds, type RawComment } from '../../../harvest/guestbook';
import { goldenMarker } from '../../../src/lib/golden';

const comment = (over: Partial<RawComment> = {}): RawComment => ({
  author: { login: 'ada' }, bodyText: 'hello orchard', createdAt: '2026-12-01T00:00:00Z', isMinimized: false, ...over,
});

describe('toSeeds', () => {
  it('keeps visible comments, newest first', () => {
    // #given
    const comments = [comment({ createdAt: '2026-12-01T00:00:00Z' }), comment({ createdAt: '2026-12-05T00:00:00Z', bodyText: 'newer' })];

    // #then
    expect(toSeeds(comments, null).map((s) => s.text)).toEqual(['newer', 'hello orchard']);
  });

  it('skips minimized comments and names deleted accounts ghost', () => {
    // #when
    const seeds = toSeeds([comment({ isMinimized: true }), comment({ author: null })], null);

    // #then
    expect(seeds).toEqual([{ author: 'ghost', text: 'hello orchard', createdAt: '2026-12-01T00:00:00Z', golden: false }]);
  });

  it('cuts text to 140 code points without splitting emoji', () => {
    // #when
    const [seed] = toSeeds([comment({ bodyText: '🌱'.repeat(SEED_TEXT_MAX + 20) })], null);

    // #then
    expect(Array.from(seed.text)).toHaveLength(SEED_TEXT_MAX);
    expect(seed.text).not.toMatch(/[\uD800-\uDBFF]$/);
  });

  it('keeps markup as literal text', () => {
    // #then
    expect(toSeeds([comment({ bodyText: '<script>alert(1)</script>' })], null)[0].text).toBe('<script>alert(1)</script>');
  });

  it('marks golden seeds and strips the marker', () => {
    // #when
    const [seed] = toSeeds([comment({ bodyText: `${goldenMarker('c')} found it` })], 'c');

    // #then
    expect(seed).toMatchObject({ golden: true, text: 'found it' });
  });

  it('ignores the marker when there is no Anomaly or it does not match', () => {
    // #then
    expect(toSeeds([comment({ bodyText: `${goldenMarker('c')} hi` })], null)[0].golden).toBe(false);
    expect(toSeeds([comment({ bodyText: `${goldenMarker('x')} hi` })], 'c')[0].golden).toBe(false);
  });

  it('drops comments that are empty once the golden marker is removed', () => {
    // #given
    const marker = goldenMarker('✦');

    // #when
    const seeds = toSeeds([comment({ bodyText: '   ' }), comment({ bodyText: marker }), comment({ bodyText: `${marker} hi` })], '✦');

    // #then
    expect(seeds.map((s) => s.text)).toEqual(['hi']);
  });
});

describe('fetchComments', () => {
  const page = (nodes: RawComment[], hasPreviousPage: boolean, startCursor: string | null) =>
    new Response(JSON.stringify({ data: { repository: { discussion: { comments: { pageInfo: { hasPreviousPage, startCursor }, nodes } } } } }));

  it('pages backward through all comments from the newest end', async () => {
    // #given
    const bodies: string[] = [];
    const fetchFn: FetchFn = async (_url, init) => {
      bodies.push(String(init?.body));
      return bodies.length === 1 ? page([comment()], true, 'c1') : page([comment({ bodyText: 'second' })], false, null);
    };

    // #when
    const comments = await fetchComments('o/r', 7, fetchFn, 'token');

    // #then
    expect(comments.map((c) => c.bodyText)).toEqual(['hello orchard', 'second']);
    expect(JSON.parse(bodies[1]).variables).toMatchObject({ owner: 'o', name: 'r', number: 7, before: 'c1' });
  });

  it('keeps the newest 500 comments when the discussion is longer', async () => {
    // #given
    let requests = 0;
    const fullPage = (): Response => {
      requests += 1;
      return page(Array.from({ length: 100 }, () => comment()), true, `c${requests}`);
    };

    // #when
    const comments = await fetchComments('o/r', 7, async () => fullPage(), 'token');

    // #then
    expect(comments).toHaveLength(500);
    expect(requests).toBe(5);
  });

  it('needs a token', async () => {
    // #then
    await expect(fetchComments('o/r', 7, async () => page([], false, null), undefined)).rejects.toThrow('GITHUB_TOKEN');
  });

  it('throws on GraphQL errors', async () => {
    // #given
    const fetchFn: FetchFn = async () => new Response(JSON.stringify({ errors: [{ message: 'Could not resolve' }] }));

    // #then
    await expect(fetchComments('o/r', 7, fetchFn, 't')).rejects.toThrow('Could not resolve');
  });
});

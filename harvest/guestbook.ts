import { goldenMarker } from '../src/lib/golden';
import type { Seed } from '../src/lib/types';
import type { FetchFn } from './github';

export const SEED_TEXT_MAX = 140;
export const MAX_COMMENTS = 500;

export interface RawComment {
  author: { login: string } | null;
  bodyText: string;
  createdAt: string;
  isMinimized: boolean;
}

const QUERY = `query($owner:String!,$name:String!,$number:Int!,$before:String){repository(owner:$owner,name:$name){discussion(number:$number){comments(last:100,before:$before){pageInfo{hasPreviousPage startCursor} nodes{author{login} bodyText createdAt isMinimized}}}}}`;

interface CommentsPage {
  data?: { repository?: { discussion?: { comments: { pageInfo: { hasPreviousPage: boolean; startCursor: string | null }; nodes: RawComment[] } } | null } };
  errors?: { message: string }[];
}

export async function fetchComments(repo: string, number: number, fetchFn: FetchFn, token: string | undefined): Promise<RawComment[]> {
  if (!token) throw new Error('reading Discussions needs GITHUB_TOKEN');
  const [owner, name] = repo.split('/');
  const comments: RawComment[] = [];
  let before: string | null = null;
  do {
    const res = await fetchFn('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'orchurate-harvest' },
      body: JSON.stringify({ query: QUERY, variables: { owner, name, number, before } }),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);
    const body = (await res.json()) as CommentsPage;
    if (body.errors?.length) throw new Error(body.errors.map((e) => e.message).join('; '));
    const page = body.data?.repository?.discussion?.comments;
    if (!page) throw new Error(`discussion #${number} not found in ${repo}`);
    comments.push(...page.nodes);
    before = page.pageInfo.hasPreviousPage ? page.pageInfo.startCursor : null;
  } while (before && comments.length < MAX_COMMENTS);
  return comments.slice(0, MAX_COMMENTS);
}

export function toSeeds(comments: RawComment[], anomalyChar: string | null): Seed[] {
  const marker = anomalyChar ? goldenMarker(anomalyChar) : null;
  return comments
    .filter((c) => !c.isMinimized)
    .map((c) => {
      const body = c.bodyText.trim();
      const golden = marker !== null && body.startsWith(marker);
      const text = Array.from(golden ? body.slice(marker.length).trim() : body).slice(0, SEED_TEXT_MAX).join('');
      return { author: c.author?.login ?? 'ghost', text, createdAt: c.createdAt, golden };
    })
    .filter((s) => s.text.length > 0)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

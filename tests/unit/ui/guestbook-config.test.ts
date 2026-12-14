import { describe, expect, it } from 'vitest';
import { discussionUrl, guestbookEnabled, type GuestbookConfig } from '../../../src/config/guestbook';

const configured: GuestbookConfig = { repo: 'a/b', repoId: 'R', category: 'Seeds', categoryId: 'C', discussionNumber: 7 };

describe('guestbook config', () => {
  it('links to the discussion thread when configured', () => {
    // #then
    expect(guestbookEnabled(configured)).toBe(true);
    expect(discussionUrl(configured)).toBe('https://github.com/a/b/discussions/7');
  });

  it('has no link when unconfigured', () => {
    // #then
    expect(discussionUrl({ ...configured, discussionNumber: null })).toBeNull();
  });
});

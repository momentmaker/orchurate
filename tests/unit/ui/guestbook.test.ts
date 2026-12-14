import { describe, expect, it } from 'vitest';
import { giscusAttributes } from '../../../src/ui/guestbook';

describe('giscusAttributes', () => {
  it('pins giscus to the one guestbook thread with our theme', () => {
    // #then
    expect(
      giscusAttributes({ repo: 'momentmaker/orchurate', repoId: 'R_1', category: 'Seeds', categoryId: 'C_1', discussionNumber: 42 }, 'https://orchurate.com'),
    ).toEqual({
      'data-repo': 'momentmaker/orchurate',
      'data-repo-id': 'R_1',
      'data-category': 'Seeds',
      'data-category-id': 'C_1',
      'data-mapping': 'number',
      'data-term': '42',
      'data-reactions-enabled': '0',
      'data-emit-metadata': '0',
      'data-input-position': 'top',
      'data-theme': 'https://orchurate.com/giscus-theme.css',
      'data-lang': 'en',
      'data-loading': 'lazy',
    });
  });
});

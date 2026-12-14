export interface GuestbookConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  discussionNumber: number | null;
}

export const GUESTBOOK: GuestbookConfig = {
  repo: 'momentmaker/orchurate',
  repoId: '',
  category: 'Seeds',
  categoryId: '',
  discussionNumber: null,
};

export function guestbookEnabled(c: GuestbookConfig = GUESTBOOK): boolean {
  return c.discussionNumber !== null && c.repoId !== '' && c.categoryId !== '';
}

export function discussionUrl(c: GuestbookConfig = GUESTBOOK): string | null {
  return c.discussionNumber === null ? null : `https://github.com/${c.repo}/discussions/${c.discussionNumber}`;
}

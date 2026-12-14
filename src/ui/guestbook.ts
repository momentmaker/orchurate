import { guestbookEnabled, type GuestbookConfig } from '../config/guestbook';
import { SITE_URL } from '../lib/seo';

export const GISCUS_SRC = 'https://giscus.app/client.js';

export function giscusAttributes(c: GuestbookConfig, origin: string): Record<string, string> {
  return {
    'data-repo': c.repo,
    'data-repo-id': c.repoId,
    'data-category': c.category,
    'data-category-id': c.categoryId,
    'data-mapping': 'number',
    'data-term': String(c.discussionNumber),
    'data-reactions-enabled': '0',
    'data-emit-metadata': '0',
    'data-input-position': 'top',
    'data-theme': `${origin}/giscus-theme.css`,
    'data-lang': 'en',
    'data-loading': 'lazy',
  };
}

export function initGuestbook(config: GuestbookConfig, doc: Document = document): void {
  const dialog = doc.getElementById('guestbook-panel') as HTMLDialogElement | null;
  const host = doc.getElementById('giscus-host');
  if (!guestbookEnabled(config) || !dialog || !host) return;
  let mounted = false;
  doc.querySelectorAll<HTMLButtonElement>('[data-plant]').forEach((button) =>
    button.addEventListener('click', () => {
      doc.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((open) => {
        if (open !== dialog) open.close();
      });
      if (!dialog.open) dialog.showModal();
      if (mounted) return;
      mounted = true;
      const script = doc.createElement('script');
      script.src = GISCUS_SRC;
      script.async = true;
      script.crossOrigin = 'anonymous';
      for (const [name, value] of Object.entries(giscusAttributes(config, SITE_URL))) script.setAttribute(name, value);
      host.appendChild(script);
    }),
  );
}

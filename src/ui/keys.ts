import { isTyping } from '../lib/dom';

export function digitIndex(e: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): number | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  return /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : null;
}

export function initKeys(doc: Document = document, win: Window = window): void {
  doc.addEventListener('keydown', (e) => {
    if (doc.querySelector('dialog[open]') || isTyping(e.target)) return;
    const index = digitIndex(e);
    if (index === null) return;
    const button = doc.querySelectorAll<HTMLButtonElement>('button[data-go]')[index];
    if (!button) return;
    e.preventDefault();
    if (button.getClientRects().length > 0) button.focus();
    win.dispatchEvent(new CustomEvent('orchard:jump', { detail: { index } }));
  });
}

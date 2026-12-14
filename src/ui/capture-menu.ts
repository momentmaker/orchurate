import { asciiDocument, asciiFromScene, captureFilename, captureSize, captureStamp, downloadBlob, maxRenderSize, renderPng, type CaptureChoice } from '../orchard/capture';
import type { OrchardHandle } from '../orchard/scene';
import { seasonFor } from '../orchard/seasons';

const LABELS: Record<CaptureChoice, string> = { screen: 'screen', desktop5k: '5k', phone: 'phone', golden: 'golden' };

export function initCaptureMenu(handle: OrchardHandle, now: () => Date, doc: Document = document): void {
  const button = doc.getElementById('capture-button');
  const menu = doc.getElementById('capture-menu');
  const status = doc.getElementById('capture-status');
  if (!button || !menu || !status) return;
  let busy = false;

  const close = (): void => {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || menu.hidden) return;
    const focusInside = menu.contains(doc.activeElement);
    close();
    if (focusInside) button.focus();
  });

  button.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });

  menu.querySelectorAll<HTMLButtonElement>('button[data-capture]').forEach((item) =>
    item.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      let clean = false;
      try {
        menu.setAttribute('aria-busy', 'true');
        const choice = item.dataset.capture as CaptureChoice | 'text';
        const date = now();
        const stamp = captureStamp(date, seasonFor(date));
        status.textContent = 'Rendering…';
        if (choice === 'text') {
          downloadBlob(new Blob([asciiDocument(asciiFromScene(handle), stamp)], { type: 'text/plain' }), captureFilename(date, null, 'txt'));
          status.textContent = 'Saved plain text.';
          clean = true;
          return;
        }
        const size = captureSize(choice, { width: window.innerWidth, height: window.innerHeight }, window.devicePixelRatio || 1, maxRenderSize(handle.renderer));
        const blob = await renderPng(handle, size, { golden: choice === 'golden', stamp: choice === 'golden' ? `${stamp} · found the Anomaly` : stamp });
        downloadBlob(blob, captureFilename(date, LABELS[choice], 'png'));
        clean = !size.capped;
        status.textContent = size.capped ? `Rendered at ${size.width}×${size.height} (your graphics card's limit).` : `Saved ${size.width}×${size.height}.`;
      } catch (err) {
        console.error('orchurate: capture failed', err);
        status.textContent = 'Capture failed. Try a smaller size.';
      } finally {
        busy = false;
        menu.removeAttribute('aria-busy');
        if (clean) close();
      }
    }),
  );
}

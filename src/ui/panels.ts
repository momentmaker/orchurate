export function panelIdFromHash(hash: string, ids: string[]): string | null {
  let id: string;
  try {
    id = decodeURIComponent(hash.replace(/^#/, ''));
  } catch {
    return null;
  }
  return ids.includes(id) ? id : null;
}

function emit(win: Window, name: string, detail: unknown): void {
  win.dispatchEvent(new CustomEvent(name, { detail }));
}

export function initPanels(doc: Document = document, win: Window = window): { open(id: string): void; openFromHash(): void } {
  const dialogs = new Map<string, HTMLDialogElement>();
  doc.querySelectorAll<HTMLDialogElement>('dialog.panel').forEach((d) => dialogs.set(d.id.replace(/^panel-/, ''), d));
  const ids = [...dialogs.keys()];

  const clearHash = () => win.history.replaceState(null, '', win.location.pathname + win.location.search);

  function open(id: string): void {
    const dialog = dialogs.get(id);
    if (!dialog) return;
    dialogs.forEach((other) => {
      if (other !== dialog && other.open) other.close();
    });
    if (!dialog.open) dialog.showModal();
    if (win.location.hash !== `#${id}`) win.history.replaceState(null, '', `#${id}`);
    emit(win, 'orchard:focus', { id });
  }

  dialogs.forEach((dialog) =>
    dialog.addEventListener('close', () => {
      const state = doc.body.dataset.orchard;
      if (state === 'running' || state === 'frozen') return;
      if (panelIdFromHash(win.location.hash, ids)) clearHash();
    }),
  );

  doc.querySelectorAll<HTMLButtonElement>('button[data-open]').forEach((button) =>
    button.addEventListener('click', () => open(button.dataset.open ?? '')),
  );

  doc.querySelectorAll<HTMLButtonElement>('button[data-go]').forEach((button) =>
    button.addEventListener('click', () => {
      const id = button.dataset.go ?? '';
      const state = doc.body.dataset.orchard;
      if (state === 'running' || state === 'frozen') emit(win, 'orchard:focus', { id });
      else open(id);
    }),
  );

  doc.querySelectorAll<HTMLElement>('li[data-project]').forEach((li) => {
    li.addEventListener('mouseenter', () => emit(win, 'orchard:highlight', { id: li.dataset.project }));
    li.addEventListener('mouseleave', () => emit(win, 'orchard:highlight', { id: null }));
  });

  win.addEventListener('orchard:open', (e) => open((e as CustomEvent<{ id: string }>).detail.id));
  win.addEventListener('orchard:hover', (e) => {
    const { id } = (e as CustomEvent<{ id: string | null }>).detail;
    doc.querySelectorAll<HTMLElement>('li[data-project]').forEach((li) => li.classList.toggle('lit', li.dataset.project === id));
  });

  win.addEventListener('hashchange', () => {
    const id = panelIdFromHash(win.location.hash, ids);
    if (id) open(id);
  });

  doc.querySelectorAll<HTMLButtonElement>('button[data-share]').forEach((button) =>
    button.addEventListener('click', async () => {
      const url = button.dataset.share ?? '';
      try {
        await win.navigator.clipboard.writeText(url);
        button.textContent = 'Link copied';
      } catch {
        button.textContent = url;
      }
      win.setTimeout(() => {
        button.textContent = 'Share';
      }, 2000);
    }),
  );

  const preset = doc.body.dataset.initialPanel;
  if (preset && ids.includes(preset)) open(preset);
  return {
    open,
    openFromHash(): void {
      const id = panelIdFromHash(win.location.hash, ids);
      if (id) open(id);
    },
  };
}

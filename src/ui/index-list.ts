const PHONE_QUERY = '(max-width: 720px)';

export function initIndexList(doc: Document = document, win: Window = window): void {
  const nav = doc.getElementById('project-list');
  const toggle = nav?.querySelector<HTMLButtonElement>('.list-toggle');
  const dockButton = doc.getElementById('dock-projects');
  if (!nav || !toggle) return;
  const phone = (): boolean => win.matchMedia(PHONE_QUERY).matches;
  const atOpening = (): boolean => doc.body.dataset.walk === 'opening';
  let pinned = false;

  const setCollapsed = (collapsed: boolean): void => {
    nav.toggleAttribute('data-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  const setSheet = (open: boolean): void => {
    if (open) nav.dataset.sheet = 'open';
    else delete nav.dataset.sheet;
    dockButton?.setAttribute('aria-expanded', String(open));
  };
  const relax = (): void => {
    pinned = false;
    setSheet(false);
    if (!atOpening()) setCollapsed(true);
  };

  toggle.addEventListener('click', () => {
    pinned = !pinned;
    setCollapsed(!pinned && !atOpening());
  });
  nav.addEventListener('mouseenter', () => {
    if (!phone()) setCollapsed(false);
  });
  nav.addEventListener('mouseleave', () => {
    if (!phone() && !pinned && !atOpening()) setCollapsed(true);
  });
  dockButton?.addEventListener('click', () => setSheet(nav.dataset.sheet !== 'open'));
  nav.querySelectorAll<HTMLButtonElement>('button[data-go]').forEach((button) => button.addEventListener('click', relax));
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') relax();
  });
  doc.addEventListener('click', (e) => {
    const target = e.target as Node | null;
    if (!target || nav.contains(target) || dockButton?.contains(target)) return;
    if (nav.dataset.sheet === 'open' || pinned) relax();
  });
  win.addEventListener('orchard:station', (e) => {
    const { kind } = (e as CustomEvent<{ kind: string }>).detail;
    if (!pinned) setCollapsed(kind !== 'opening');
  });
}

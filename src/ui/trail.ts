import type { OrchardHandle, StationDetail } from '../orchard/scene';
import { projectIndexAt } from '../orchard/walk';

export function initTrail(handle: OrchardHandle, doc: Document = document): void {
  const dots = [...doc.querySelectorAll<HTMLButtonElement>('#trail button[data-station]')];
  const announcer = doc.getElementById('walk-announcer');
  const goto = (station: number): void => {
    window.dispatchEvent(new CustomEvent('orchard:goto', { detail: { station } }));
  };

  doc.querySelectorAll<HTMLButtonElement>('#trail button[data-station], .clearing-card .back[data-station]').forEach((button) =>
    button.addEventListener('click', () => goto(Number(button.dataset.station))),
  );

  const onStation = ({ station, kind }: StationDetail): void => {
    dots.forEach((dot) => {
      const s = Number(dot.dataset.station);
      dot.classList.toggle('on', s === station);
      dot.classList.toggle('passed', s < station);
      if (s === station) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (!announcer) return;
    const projectIndex = projectIndexAt(handle.walk, station);
    announcer.textContent = kind === 'clearing' ? 'The clearing' : projectIndex !== null ? handle.overview.projects[projectIndex].entry.name : '';
  };
  window.addEventListener('orchard:station', (e) => onStation((e as CustomEvent<StationDetail>).detail));
  onStation(handle.currentStation());
}

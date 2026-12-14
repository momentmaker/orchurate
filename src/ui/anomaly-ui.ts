import { anomalyFoundAt } from './anomaly-store';

export function revealAnomalyUnlocks(doc: Document = document): void {
  doc.querySelectorAll<HTMLElement>('[data-anomaly-unlock]').forEach((el) => {
    el.hidden = false;
  });
}

export function initAnomalyUnlocks(doc: Document = document): void {
  if (anomalyFoundAt()) revealAnomalyUnlocks(doc);
}

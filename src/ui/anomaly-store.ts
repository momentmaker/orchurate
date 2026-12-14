export const ANOMALY_KEY = 'orchurate.anomaly';

export function anomalyFoundAt(storage: Pick<Storage, 'getItem'> = localStorage): string | null {
  try {
    return storage.getItem(ANOMALY_KEY);
  } catch {
    return null;
  }
}

export function markAnomalyFound(date: Date, storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(ANOMALY_KEY, date.toISOString());
  } catch (err) {
    console.warn('orchurate: could not remember the Anomaly; the unlock lasts for this visit only', err);
  }
}

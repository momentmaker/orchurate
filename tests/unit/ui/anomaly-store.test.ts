import { describe, expect, it } from 'vitest';
import { ANOMALY_KEY, anomalyFoundAt, markAnomalyFound } from '../../../src/ui/anomaly-store';

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

describe('anomaly store', () => {
  it('remembers when the Anomaly was found', () => {
    // #given
    const storage = memory();

    // #when
    markAnomalyFound(new Date('2026-12-13T00:00:00Z'), storage);

    // #then
    expect(storage.getItem(ANOMALY_KEY)).toBe('2026-12-13T00:00:00.000Z');
    expect(anomalyFoundAt(storage)).toBe('2026-12-13T00:00:00.000Z');
  });

  it('survives storage that throws', () => {
    // #given
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } as unknown as Storage;

    // #then
    expect(anomalyFoundAt(broken)).toBeNull();
    expect(() => markAnomalyFound(new Date(), broken)).not.toThrow();
  });
});

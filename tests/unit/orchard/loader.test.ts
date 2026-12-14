import { describe, expect, it } from 'vitest';
import { createDetailLoader } from '../../../src/orchard/loader';

describe('createDetailLoader', () => {
  it('fetches each detail once', async () => {
    // #given
    const calls: string[] = [];
    const loader = createDetailLoader(async (url) => {
      calls.push(url);
      return { id: 'kept', files: [], glyphs: { chars: [], file: [], line: [] }, commits: [] };
    });

    // #when
    await Promise.all([loader.load('kept'), loader.load('kept')]);

    // #then
    expect(calls).toEqual(['/data/kept.json']);
  });

  it('resolves null when the fetch fails', async () => {
    // #given
    const loader = createDetailLoader(async () => {
      throw new Error('offline');
    });

    // #then
    await expect(loader.load('kept')).resolves.toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { ProjectEntry } from '../../../src/lib/types';
import type { FetchFn } from '../../../harvest/github';
import { checkLinks } from '../../../harvest/links';

const entry = (id: string, url?: string): ProjectEntry => ({
  id, name: id, url, tagline: 't', kind: 'app', zone: 'grove', links: [],
});

describe('checkLinks', () => {
  it('warns about error statuses and unreachable links only', async () => {
    // #given
    const fetchFn: FetchFn = async (url) => {
      if (url === 'https://down.example/') throw new Error('ECONNREFUSED');
      return new Response('', { status: url === 'https://gone.example/' ? 404 : 200 });
    };
    const entries = [
      entry('ok', 'https://ok.example/'),
      entry('gone', 'https://gone.example/'),
      entry('down', 'https://down.example/'),
      entry('seed'),
    ];

    // #when
    const warnings = await checkLinks(entries, fetchFn);

    // #then
    expect(warnings).toEqual([
      'gone: https://gone.example/ answered 404',
      'down: https://down.example/ unreachable (ECONNREFUSED)',
    ]);
  });

  it('checks extra links too', async () => {
    // #given
    const fetchFn: FetchFn = async () => new Response('', { status: 500 });
    const e = { ...entry('x', 'https://x.example/'), links: [{ label: 'Store', url: 'https://store.example/' }] };

    // #then
    expect(await checkLinks([e], fetchFn)).toHaveLength(2);
  });
});

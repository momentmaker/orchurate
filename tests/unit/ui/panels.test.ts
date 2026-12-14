import { describe, expect, it } from 'vitest';
import { panelIdFromHash } from '../../../src/ui/panels';

const ids = ['kept', 'ehlo'];

describe('panelIdFromHash', () => {
  it('returns a known id', () => {
    // #then
    expect(panelIdFromHash('#kept', ids)).toBe('kept');
  });

  it('ignores unknown ids, empty hashes and junk', () => {
    // #then
    expect(panelIdFromHash('#nope', ids)).toBeNull();
    expect(panelIdFromHash('', ids)).toBeNull();
    expect(panelIdFromHash('#%3Cscript%3E', ids)).toBeNull();
    expect(panelIdFromHash('#%E0%A4%A', ids)).toBeNull();
  });
});

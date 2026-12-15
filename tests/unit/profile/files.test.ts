import { describe, expect, it } from 'vitest';
import { profileFiles } from '../../../src/profile/files';
import { fixtureInput, fixtureOverview, fixtureProject } from '../../helpers/profile-fixture';

describe('profileFiles', () => {
  it('names a banner, rings and a tile per project in both modes, plus the block', () => {
    // #when
    const names = profileFiles(fixtureInput(fixtureOverview([fixtureProject('kept'), fixtureProject('ehlo')]))).map((f) => f.name);

    // #then
    expect(names.sort()).toEqual(
      [
        'banner-day.svg',
        'banner-night.svg',
        'block.md',
        'rings-day.svg',
        'rings-night.svg',
        'tree-ehlo-day.svg',
        'tree-ehlo-night.svg',
        'tree-kept-day.svg',
        'tree-kept-night.svg',
      ].sort(),
    );
  });
});

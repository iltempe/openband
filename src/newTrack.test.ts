import { describe, expect, it } from 'vitest';
import { emptyProject, makeTrack } from './store';

describe('a new track (issue #26)', () => {
  it('an audio track starts dry: no reverb, no echo', () => {
    const t = makeTrack(emptyProject(), 'audio');
    expect([t.reverb, t.delay]).toEqual([0, 0]);
  });
  it('instruments keep a touch of the shared reverb', () => {
    expect(makeTrack(emptyProject(), 'instrument').reverb).toBeGreaterThan(0);
  });
});

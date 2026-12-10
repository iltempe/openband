import { describe, expect, it, vi } from 'vitest';
import { VOLUME_MAX, faderToDb, faderToVolume, volumeToFader } from './music';

vi.mock('./audio/engine', () => ({ engine: new Proxy({}, { get: () => () => undefined }) }));
const { useStore } = await import('./store');
const { commands } = await import('./commands');

// Issue #34: the faders reach +6 dB (they stopped at +1.9 dB), with 0 dB three quarters of the way up.
describe('fader taper', () => {
  it('puts 0 dB at 3/4 and +6 dB at the top', () => {
    expect(faderToVolume(0.75)).toBeCloseTo(0.8, 4);
    expect(faderToDb(faderToVolume(1))).toBeCloseTo(6.02, 2);
    expect(faderToDb(VOLUME_MAX)).toBeCloseTo(6.02, 2);
    expect(faderToVolume(0)).toBe(0);
  });
  it('round-trips volume ↔ position', () => {
    for (const v of [0.05, 0.3, 0.8, 1, 1.25, 1.6]) expect(faderToVolume(volumeToFader(v))).toBeCloseTo(v, 3);
    expect(volumeToFader(5)).toBe(1);
  });
  it('is finer above unity than a linear fader: −20 dB sits about a third of the way up', () => {
    const pos = volumeToFader(0.8 * Math.pow(10, -20 / 20));
    expect(pos).toBeGreaterThan(0.25);
    expect(pos).toBeLessThan(0.4);
  });
  it('lets update_track and set_master_volume go up to +6 dB, no further', async () => {
    commands.new_project({ name: 'Faders', bpm: 120 });
    const { track_id: id } = (await commands.add_track({ kind: 'instrument' })) as { track_id: string };
    commands.update_track({ track_id: id, volume: 1.6 });
    expect(useStore.getState().project.tracks.find((t) => t.id === id)!.volume).toBe(1.6);
    commands.update_track({ track_id: id, volume: 3 });
    expect(useStore.getState().project.tracks.find((t) => t.id === id)!.volume).toBe(VOLUME_MAX);
    commands.set_master_volume({ volume: 1.6 });
    expect(useStore.getState().project.masterVolume).toBe(1.6);
  });
});

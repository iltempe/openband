import { describe, expect, it } from 'vitest';
import { DRUM_PAD_ORDER, drumByPitch, drumPitchFromMidi } from './music';

describe('drum notes from a MIDI device (issue #25)', () => {
  it('chromatic from C1: a chromatic scale plays the pads in order, kick to crash, each once', () => {
    const played = Array.from({ length: 11 }, (_, i) => drumByPitch(drumPitchFromMidi(36 + i, 'chromatic'))!.name);
    expect(played).toEqual(['Kick', 'Snare', 'Clap', 'Rim', 'Closed hi-hat', 'Open hi-hat', 'Low tom', 'Mid tom', 'High tom', 'Ride', 'Crash']);
    expect(played).toEqual(DRUM_PAD_ORDER.map((d) => d.name));
  });
  it('General MIDI: GM notes play their piece, and the ones the kit lacks the closest one', () => {
    expect([36, 38, 42, 46, 49, 51].map((p) => drumPitchFromMidi(p, 'gm'))).toEqual([36, 38, 42, 46, 49, 51]);
    // Electric snare, floor toms, pedal hi-hat, low-mid tom: no more silent keys between 36 and 51.
    expect([40, 41, 43, 44, 47].map((p) => drumPitchFromMidi(p, 'gm'))).toEqual([38, 45, 45, 42, 48]);
    for (let p = 35; p <= 51; p++) expect(drumByPitch(drumPitchFromMidi(p, 'gm'))).toBeTruthy();
  });
  it('outside the pads, chromatic falls back on General MIDI', () => {
    expect(drumPitchFromMidi(49, 'chromatic')).toBe(49);
    expect(drumPitchFromMidi(47, 'chromatic')).toBe(48);
  });
});

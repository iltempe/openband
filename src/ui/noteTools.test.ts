import { describe, expect, it } from 'vitest';
import { boxSelection, notesInBox } from './noteTools';

const n = (id: string, pitch: number, start: number, duration = 1) => ({ id, pitch, start, duration, velocity: 0.8 });
const notes = [n('a', 60, 0), n('b', 62, 1), n('c', 64, 4), n('d', 72, 1.5)];

describe('MIDI editor range select (issue #57)', () => {
  it('selects the notes a box touches, in time and pitch, drawn either way', () => {
    expect(notesInBox(notes, { fromBeat: 0.5, toBeat: 2, low: 60, high: 64 }).map((x) => x.id)).toEqual(['a', 'b']);
    expect(notesInBox(notes, { fromBeat: 2, toBeat: 0.5, low: 64, high: 60 }).map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('a note that only ends where the box starts is not touched', () => {
    expect(notesInBox(notes, { fromBeat: 1, toBeat: 1.2, low: 60, high: 60 })).toEqual([]);
  });
  it('⇧ adds to the selection, a plain box replaces it', () => {
    expect(boxSelection(['c'], ['a', 'b'], true)).toEqual(['c', 'a', 'b']);
    expect(boxSelection(['c'], ['a'], false)).toEqual(['a']);
  });
});

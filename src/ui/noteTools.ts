// The MIDI editor's tools (issue #57, as in Cubase): the pencil draws notes (a click on empty grid adds one);
// the arrow selects them — drag a box over empty grid to select every note it touches, then Delete,
// quantize, move or change their velocity together. The choice is kept in this browser.
import { create } from 'zustand';
import type { Note } from '../types';

export type NoteTool = 'pencil' | 'select';
const KEY = 'openband.noteTool';
const load = (): NoteTool => {
  try {
    return localStorage.getItem(KEY) === 'select' ? 'select' : 'pencil';
  } catch {
    return 'pencil';
  }
};

export const useNoteTool = create<{ tool: NoteTool }>(() => ({ tool: load() }));

export function setNoteTool(tool: NoteTool) {
  useNoteTool.setState({ tool });
  try {
    localStorage.setItem(KEY, tool);
  } catch {
    // not kept
  }
}

/** A box on the piano roll, in beats (from the region start) and pitches (both ends included). */
export interface NoteBox {
  fromBeat: number;
  toBeat: number;
  low: number;
  high: number;
}

/** The notes a box touches: any overlap in time, a pitch inside its rows. */
export function notesInBox(notes: Note[], b: NoteBox): Note[] {
  const from = Math.min(b.fromBeat, b.toBeat);
  const to = Math.max(b.fromBeat, b.toBeat);
  const low = Math.min(b.low, b.high);
  const high = Math.max(b.low, b.high);
  return notes.filter((n) => n.pitch >= low && n.pitch <= high && n.start < to && n.start + n.duration > from);
}

/** A box drawn with ⇧ adds to the selection; without, it replaces it. */
export function boxSelection(current: string[], inBox: string[], add: boolean): string[] {
  return add ? [...new Set([...current, ...inBox])] : inBox;
}

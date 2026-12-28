import { describe, expect, it } from 'vitest';
import type { Note, Region, Take } from './types';
import { checkSegments, compAudioPcm, compCuts, compNotes, cutSegment, moveCut, nextTakeName, paintSegment, pickSegment, shiftedOffset, shuffled, takesFromPasses, withTakes } from './takes';

let k = 0;
const id = () => `id${++k}`;
const n = (pitch: number, start: number, duration: number): Note => ({ id: id(), pitch, start, duration, velocity: 0.8 });
const take = (tid: string, notes: Note[]): Take => ({ id: tid, name: tid, notes, createdAt: 0, author: 'ai' });

describe('takes', () => {
  it('turns the current content into Take 1, and keeps edits of the active take', () => {
    const r: Region = { id: 'r', trackId: 't', name: 'Bass', start: 0, length: 4, notes: [n(40, 0, 1)] };
    const a = withTakes(r, 1, id);
    expect(a.takes).toHaveLength(1);
    expect(a.takes[0]).toMatchObject({ name: 'Take 1', author: 'user' });
    expect(a.takes[0].notes[0].pitch).toBe(40);
    const edited: Region = { ...r, notes: [n(43, 0, 2)], takes: [...a.takes, take('t2', [n(50, 0, 1)])], activeTakeId: a.activeTakeId };
    const b = withTakes(edited, 2, id);
    expect(b.takes[0].notes[0].pitch).toBe(43);
    expect(b.takes[1].notes[0].pitch).toBe(50);
    expect(nextTakeName(b.takes)).toBe('Take 3');
  });

  it('comps takes, cutting notes at the segment boundaries', () => {
    const A = take('A', [n(60, 0, 1), n(62, 1.5, 1), n(64, 3, 1)]); // 62 spans the boundary at beat 2
    const B = take('B', [n(70, 0, 4), n(72, 2.5, 0.5), n(74, 1.98, 0.04)]); // 70 starts before the segment
    const segs = checkSegments([{ from_beat: 2, to_beat: 4, take_id: 'B' }, { from_beat: 0, to_beat: 2, take_id: 'A' }], [A, B], 4);
    const notes = compNotes([A, B], segs, id);
    expect(notes.map((x) => [x.pitch, x.start, x.duration])).toEqual([
      [60, 0, 1],
      [62, 1.5, 0.5], // cut at 2
      [70, 2, 2], // begins at 2
      [72, 2.5, 0.5],
    ]);
    // 74 has only 0.02 beats inside B's segment: dropped. A's 64 is outside A's segment.
    expect(new Set(notes.map((x) => x.id)).size).toBe(notes.length);
  });

  it('rejects bad segments', () => {
    const A = take('A', []);
    expect(() => checkSegments([{ from_beat: 0, to_beat: 2, take_id: 'X' }], [A], 4)).toThrow(/not found/);
    expect(() => checkSegments([{ from_beat: 0, to_beat: 3, take_id: 'A' }, { from_beat: 2, to_beat: 4, take_id: 'A' }], [A], 4)).toThrow(/overlap/);
    expect(() => checkSegments([{ from_beat: 0, to_beat: 5, take_id: 'A' }], [A], 4)).toThrow(/inside/);
  });

  it('makes one take per loop pass', () => {
    const notes = [
      { ...n(60, 8, 1), pass: 0 },
      { ...n(62, 9, 1), pass: 0 },
      { ...n(64, 8.5, 1), pass: 2 },
    ];
    const takes = takesFromPasses(notes, 8, 4, 0, id);
    expect(takes.map((t) => t.name)).toEqual(['Take 1', 'Take 2']);
    expect(takes[0].notes.map((x) => x.start)).toEqual([0, 1]);
    expect(takes[1].notes[0]).not.toHaveProperty('pass');
    expect(takes[1].notes[0].start).toBe(0.5);
  });

  it('shuffles without losing items', () => {
    let s = 3;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = shuffled(['a', 'b', 'c', 'd'], rnd);
    expect([...out].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('audio comping on lanes (issue #35)', () => {
  const seg = (from_beat: number, to_beat: number, take_id: string) => ({ from_beat, to_beat, take_id });
  it('painting a range gives it to that take and keeps the cuts around it', () => {
    const all = [seg(0, 16, 'a')];
    const one = paintSegment(all, 4, 8, 'b');
    expect(one).toEqual([seg(0, 4, 'a'), seg(4, 8, 'b'), seg(8, 16, 'a')]);
    // dragged right to left: the same
    expect(paintSegment(all, 8, 4, 'b')).toEqual(one);
    // a click on take c inside the second segment takes that whole segment
    expect(pickSegment(one, 5, 'c')).toEqual([seg(0, 4, 'a'), seg(4, 8, 'c'), seg(8, 16, 'a')]);
    // a cut splits without changing what plays
    expect(cutSegment(one, 12)).toEqual([seg(0, 4, 'a'), seg(4, 8, 'b'), seg(8, 12, 'a'), seg(12, 16, 'a')]);
    expect(pickSegment(cutSegment(one, 12), 13, 'c')).toEqual([seg(0, 4, 'a'), seg(4, 8, 'b'), seg(8, 12, 'a'), seg(12, 16, 'c')]);
  });
  it('the audio comp plays each segment from its take, with an equal-power crossfade at the cut', () => {
    const sr = 1000;
    const bpm = 60; // a beat is a second
    const a = { pcm: new Float32Array(4000).fill(0.5), sampleRate: sr, offset: 0, gain: 1 };
    const b = { pcm: new Float32Array(4000).fill(-0.5), sampleRate: sr, offset: 0, gain: 2 };
    const out = compAudioPcm({ a, b }, [seg(0, 2, 'a'), seg(2, 4, 'b')], bpm, sr, 4, 0.02);
    expect(out.length).toBe(4000);
    expect(out[500]).toBeCloseTo(0.5);
    expect(out[3500]).toBeCloseTo(-1); // b's own gain
    // the cut at 2 s: 10 ms each side, the power of the two weights sums to 1
    expect(out[1989]).toBeCloseTo(0.5);
    expect(out[2010]).toBeCloseTo(-1);
    // in the middle of the fade both are heard at about 0.707 each (equal power, not equal gain)
    expect(out[2000]).toBeCloseTo(0.5 * Math.cos(((10.5 / 20) * Math.PI) / 2) - 1 * Math.sin(((10.5 / 20) * Math.PI) / 2), 5);
  });
  it('reads a take from where the region starts in it, at another sample rate, and leaves gaps silent', () => {
    const pcm = new Float32Array(2000);
    for (let i = 0; i < pcm.length; i++) pcm[i] = i / 2000;
    const src = { pcm, sampleRate: 2000, offset: 0.25, gain: 1 };
    const out = compAudioPcm({ s: src }, [seg(0, 0.5, 's')], 60, 1000, 1, 0.01);
    expect(out[0]).toBeCloseTo(0.25, 3);
    expect(out[400]).toBeCloseTo(0.65, 3);
    expect(out[700]).toBe(0);
  });
});

describe('moving the comp and its takes (issues #46, #50)', () => {
  const segs = [
    { from_beat: 0, to_beat: 4, take_id: 'a' },
    { from_beat: 4, to_beat: 6, take_id: 'b' },
    { from_beat: 6, to_beat: 8, take_id: 'a' },
  ];
  it('lists the cuts between touching segments', () => {
    expect(compCuts(segs)).toEqual([4, 6]);
    expect(compCuts([{ from_beat: 0, to_beat: 2, take_id: 'a' }, { from_beat: 3, to_beat: 4, take_id: 'b' }])).toEqual([]);
  });
  it('a cut moves both segments it divides, and stays inside them', () => {
    expect(moveCut(segs, 4, 5)).toEqual([
      { from_beat: 0, to_beat: 5, take_id: 'a' },
      { from_beat: 5, to_beat: 6, take_id: 'b' },
      { from_beat: 6, to_beat: 8, take_id: 'a' },
    ]);
    const past = moveCut(segs, 4, 7);
    expect(past[1].from_beat).toBeLessThan(6);
    expect(past[0].to_beat).toBe(past[1].from_beat);
    expect(moveCut(segs, 3, 5)).toEqual(segs);
  });
  it('a take moved later reads its file from earlier', () => {
    expect(shiftedOffset(1, 2, 120)).toBe(0);
    expect(shiftedOffset(0, 1, 120)).toBe(-0.5);
    expect(shiftedOffset(0, -1, 60)).toBe(1);
  });
});

describe('lane slices as clips (issues #61, #62, #63)', () => {
  it('moving a slice moves only it, with its audio, and leaves silence where it was', async () => {
    const { movePiece } = await import('./takes');
    const segs = [
      { from_beat: 0, to_beat: 4, take_id: 'a' },
      { from_beat: 4, to_beat: 6, take_id: 'b' },
      { from_beat: 6, to_beat: 16, take_id: 'a' },
    ];
    const out = movePiece(segs, 5, 'b', 1);
    expect(out).toEqual([
      { from_beat: 0, to_beat: 4, take_id: 'a' },
      { from_beat: 5, to_beat: 7, take_id: 'b', shift: 1 },
      { from_beat: 7, to_beat: 16, take_id: 'a' },
    ]);
    // Moved again, the shift adds up.
    expect(movePiece(out, 5.5, 'b', -0.5).find((s) => s.take_id === 'b')).toEqual({ from_beat: 4.5, to_beat: 6.5, take_id: 'b', shift: 0.5 });
  });
  it('dragging a slice on a lane that was not playing there gives it to that take', async () => {
    const { movePiece } = await import('./takes');
    const out = movePiece([{ from_beat: 0, to_beat: 4, take_id: 'a', gain: 2 }], 1, 'b', -1);
    expect(out).toEqual([{ from_beat: -1, to_beat: 3, take_id: 'b', shift: -1 }]);
  });
  it('each slice has its own gain, and the comp audio uses it and the shift', async () => {
    const { setPieceGain, compAudioPcm } = await import('./takes');
    const segs = setPieceGain([{ from_beat: 0, to_beat: 1, take_id: 'a' }, { from_beat: 1, to_beat: 2, take_id: 'a' }], 1, 0.5);
    expect(segs[1].gain).toBe(0.5);
    expect(setPieceGain(segs, 1, 1)[1]).not.toHaveProperty('gain');
    // A ramp as the take: sample i = i. 60 bpm, 4 Hz: one beat = 4 samples.
    const pcm = Float32Array.from({ length: 16 }, (_, i) => i);
    const out = compAudioPcm({ a: { pcm, sampleRate: 4, offset: 0, gain: 1 } }, [{ from_beat: 0, to_beat: 1, take_id: 'a' }, { from_beat: 2, to_beat: 3, take_id: 'a', shift: 1, gain: 0.5 }], 60, 4, 3, 0);
    expect([...out]).toEqual([0, 1, 2, 3, 0, 0, 0, 0, 2, 2.5, 3, 3.5]);
  });
  it('the region grows only for audible audio, snapped outward, never before the song start', async () => {
    const { audibleSpan, growth, clipSegments } = await import('./takes');
    const pcm = new Float32Array(100);
    pcm[30] = 0.001; // −60 dB: noise floor
    pcm[40] = 0.1;
    pcm[60] = 0.2;
    expect(audibleSpan(pcm, 0, 100)).toEqual({ first: 40, last: 60 });
    expect(audibleSpan(pcm, 0, 35)).toBeNull();
    expect(growth(0.6, 0, 8)).toEqual({ left: 0.75, right: 0 });
    expect(growth(3, 1.1, 2)).toEqual({ left: 2, right: 1.25 });
    expect(clipSegments([{ from_beat: -1, to_beat: 2, take_id: 'a' }, { from_beat: 9, to_beat: 10, take_id: 'a' }], 8)).toEqual([{ from_beat: 0, to_beat: 2, take_id: 'a' }]);
  });
});

// Takes and comping (F12). Pure: no store, no audio — the commands apply what these return.
import type { Note, Region, Take } from './types';

export interface CompSegment {
  from_beat: number;
  to_beat: number;
  take_id: string;
  /**
   * Issue #61: this slice's own clip gain (× the take's), 1 when missing. Issue #63: how far this slice was
   * moved, in beats (later > 0): it plays its take's audio from `shift` beats before where it sits.
   */
  gain?: number;
  shift?: number;
}

/** Shortest note kept when comping cuts one at a segment boundary (a 64th). */
const MIN_NOTE = 1 / 16;

const cloneNotes = (notes: Note[]) => notes.map((n) => ({ ...n }));

/** The takes of a region; the first time, its current content becomes "Take 1". */
export function withTakes(r: Region, now: number, idFor: () => string): { takes: Take[]; activeTakeId: string } {
  if (r.takes?.length) {
    const active = r.takes.find((t) => t.id === r.activeTakeId) ?? r.takes[r.takes.length - 1];
    // The region holds the active take's current content (the user may have edited it).
    const takes = r.takes.map((t) => (t.id === active.id ? { ...t, notes: cloneNotes(r.notes), audio: r.audio ? { ...r.audio } : undefined } : t));
    return { takes, activeTakeId: active.id };
  }
  const first: Take = { id: idFor(), name: 'Take 1', notes: cloneNotes(r.notes), audio: r.audio ? { ...r.audio } : undefined, createdAt: now, author: 'user' };
  return { takes: [first], activeTakeId: first.id };
}

/** Next free "Take n" name. */
export function nextTakeName(takes: Take[]): string {
  let n = takes.length + 1;
  while (takes.some((t) => t.name === `Take ${n}`)) n++;
  return `Take ${n}`;
}

/** Validate and sort comp segments: inside the region, non-overlapping, known takes. */
export function checkSegments(segments: CompSegment[], takes: Take[], length: number): CompSegment[] {
  if (!segments.length) throw new Error('Give at least one segment');
  const sorted = [...segments].sort((a, b) => a.from_beat - b.from_beat);
  sorted.forEach((s, i) => {
    if (!takes.some((t) => t.id === s.take_id)) throw new Error(`Take "${s.take_id}" not found in this region`);
    if (!(s.to_beat > s.from_beat)) throw new Error('Each segment needs to_beat > from_beat');
    if (s.from_beat < 0 || s.to_beat > length + 1e-9) throw new Error(`Segments must lie inside the region (0–${length} beats)`);
    if (i && s.from_beat < sorted[i - 1].to_beat - 1e-9) throw new Error('Segments overlap');
  });
  return sorted;
}

/**
 * Build the comp: from each segment, the notes of its take that sound inside it, cut at the
 * segment boundaries (a note held across a boundary ends there; one started earlier begins there).
 */
export function compNotes(takes: Take[], segments: CompSegment[], idFor: () => string): Note[] {
  const out: Note[] = [];
  for (const s of segments) {
    const take = takes.find((t) => t.id === s.take_id)!;
    for (const n of take.notes) {
      const start = Math.max(n.start, s.from_beat);
      const end = Math.min(n.start + n.duration, s.to_beat);
      if (end - start < MIN_NOTE - 1e-9) continue;
      out.push({ ...n, id: idFor(), start: +start.toFixed(4), duration: +(end - start).toFixed(4) });
    }
  }
  return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

export interface PassNote extends Note {
  /** Loop pass (0-based) the note was played in. */
  pass: number;
}

/** Cycle recording: one take per loop pass that has notes, positions relative to the loop start. */
export function takesFromPasses(notes: PassNote[], loopStart: number, loopLength: number, now: number, idFor: () => string): Take[] {
  const passes = [...new Set(notes.map((n) => n.pass))].sort((a, b) => a - b);
  return passes.map((p, i) => ({
    id: idFor(),
    name: `Take ${i + 1}`,
    notes: notes
      .filter((n) => n.pass === p)
      .map(({ pass: _, ...n }) => ({ ...n, start: +(n.start - loopStart).toFixed(4), duration: Math.min(n.duration, loopLength - (n.start - loopStart)) }))
      .filter((n) => n.start >= 0 && n.start < loopLength),
    createdAt: now + i,
    author: 'user' as const,
  }));
}

/** Fisher–Yates with an injectable random source (for the blind test). */
export function shuffled<T>(xs: T[], rnd: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------------------------------------------------------------- audio comping on lanes (issue #35)

/** A take's audio as the comp reads it: its samples (mono), where the region starts in them, its gain. */
export interface PcmSource {
  pcm: Float32Array;
  sampleRate: number;
  /** Seconds into the samples where the region starts. */
  offset: number;
  gain: number;
}

/**
 * The comp's audio: each segment from its take, joined to the next by an equal-power crossfade of `fade`
 * seconds centred on the cut (a segment with no neighbour starts or ends sharp). Where no segment is, silence.
 */
export function compAudioPcm(sources: Record<string, PcmSource>, segments: CompSegment[], bpm: number, sr: number, lengthBeats: number, fade = 0.01): Float32Array {
  const spb = 60 / bpm;
  const n = Math.max(1, Math.round(lengthBeats * spb * sr));
  const out = new Float32Array(n);
  const h = Math.max(1, Math.round((fade * sr) / 2));
  const read = (src: PcmSource, i: number, shiftS = 0) => {
    const j = (src.offset + i / sr - shiftS) * src.sampleRate;
    const k = Math.floor(j);
    if (k < 0 || k >= src.pcm.length) return 0;
    const a = src.pcm[k];
    const b = k + 1 < src.pcm.length ? src.pcm[k + 1] : 0;
    return (a + (b - a) * (j - k)) * src.gain;
  };
  const near = (x: number, y: number) => Math.abs(x - y) < 1e-6;
  segments.forEach((s, idx) => {
    const src = sources[s.take_id];
    if (!src) return;
    const a = Math.round(s.from_beat * spb * sr);
    const b = Math.min(n, Math.round(s.to_beat * spb * sr));
    const joinIn = idx > 0 && near(segments[idx - 1].to_beat, s.from_beat);
    const joinOut = idx < segments.length - 1 && near(segments[idx + 1].from_beat, s.to_beat);
    const from = Math.max(0, joinIn ? a - h : a);
    const to = Math.min(n, joinOut ? b + h : b);
    for (let i = from; i < to; i++) {
      let w = 1;
      if (joinIn && i < a + h) w *= Math.sin((((i - (a - h) + 0.5) / (2 * h)) * Math.PI) / 2);
      if (joinOut && i >= b - h) w *= Math.cos((((i - (b - h) + 0.5) / (2 * h)) * Math.PI) / 2);
      out[i] += read(src, i, (s.shift ?? 0) * spb) * w * (s.gain ?? 1);
    }
  });
  return out;
}

/** The comp with [from, to) given to `takeId`: what it covers is cut out of the others; the other cuts stay. */
export function paintSegment(segments: CompSegment[], from: number, to: number, takeId: string): CompSegment[] {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  if (!(b > a)) return segments.map((s) => ({ ...s }));
  const rest = segments.flatMap((s) => (s.to_beat <= a || s.from_beat >= b ? [{ ...s }] : [...(s.from_beat < a ? [{ ...s, to_beat: a }] : []), ...(s.to_beat > b ? [{ ...s, from_beat: b }] : [])]));
  return [...rest, { from_beat: a, to_beat: b, take_id: takeId }].sort((x, y) => x.from_beat - y.from_beat);
}

// ---------------------------------------------------------------- slices as clips (issues #61, #62, #63)

/** The segment that sits at `beat`, if any (its index). */
export const segmentAt = (segments: CompSegment[], beat: number) => segments.findIndex((s) => beat >= s.from_beat - 1e-9 && beat < s.to_beat - 1e-9);

/**
 * Issue #63: move the slice at `beat` on a take's lane by `by` beats, as a clip of its own: its edges and its
 * audio move together, what it lands on is cut away from the other slices, and where it was is left silent.
 * A slice that was playing another take is given to this take first. The result may reach outside the
 * region (before 0 or past its end): the caller extends the region or trims it (issue #62).
 */
export function movePiece(segments: CompSegment[], beat: number, takeId: string, by: number): CompSegment[] {
  const i = segmentAt(segments, beat);
  if (i < 0 || !by) return segments.map((s) => ({ ...s }));
  const s = segments[i];
  const own = s.take_id === takeId ? s : { from_beat: s.from_beat, to_beat: s.to_beat, take_id: takeId };
  const moved: CompSegment = { ...own, from_beat: +(s.from_beat + by).toFixed(6), to_beat: +(s.to_beat + by).toFixed(6), shift: +((own.shift ?? 0) + by).toFixed(6) };
  const a = moved.from_beat;
  const b = moved.to_beat;
  const rest = segments
    .filter((_, k) => k !== i)
    .flatMap((x) => (x.to_beat <= a || x.from_beat >= b ? [{ ...x }] : [...(x.from_beat < a ? [{ ...x, to_beat: a }] : []), ...(x.to_beat > b ? [{ ...x, from_beat: b }] : [])]));
  return [...rest, moved].sort((x, y) => x.from_beat - y.from_beat);
}

/** Issue #61: the slice at index `i` with its own clip gain (linear, × the take's). */
export function setPieceGain(segments: CompSegment[], i: number, gain: number): CompSegment[] {
  return segments.map((s, k) => {
    if (k !== i) return { ...s };
    const g = Math.max(0, Math.min(4, gain));
    const { gain: _, ...rest } = s;
    return Math.abs(g - 1) < 1e-4 ? rest : { ...rest, gain: +g.toFixed(4) };
  });
}

/** Segments kept inside [0, length]: those outside go, those across an edge are cut there. */
export function clipSegments(segments: CompSegment[], length: number): CompSegment[] {
  return segments.flatMap((s) => {
    const a = Math.max(0, s.from_beat);
    const b = Math.min(length, s.to_beat);
    return b - a > 1e-6 ? [{ ...s, from_beat: a, to_beat: b }] : [];
  });
}

/** Segments after the region grew by `d` beats on the left: everything sits `d` later in it. */
export const shiftSegments = (segments: CompSegment[], d: number): CompSegment[] => segments.map((s) => ({ ...s, from_beat: +(s.from_beat + d).toFixed(6), to_beat: +(s.to_beat + d).toFixed(6) }));

/**
 * Issue #62: the first and last sample louder than `thresholdDb` (−50 dBFS by default, above a typical noise
 * floor) between `from` and `to` (sample indexes), or null when it is all silence there.
 */
export function audibleSpan(pcm: Float32Array, from: number, to: number, thresholdDb = -50): { first: number; last: number } | null {
  const lim = 10 ** (thresholdDb / 20);
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(pcm.length, Math.ceil(to));
  let first = -1;
  for (let i = a; i < b; i++) if (Math.abs(pcm[i]) > lim) { first = i; break; }
  if (first < 0) return null;
  let last = first;
  for (let i = b - 1; i > first; i--) if (Math.abs(pcm[i]) > lim) { last = i; break; }
  return { first, last };
}

/**
 * Issue #62: how far a region must grow so that audible audio moved past its edges is heard. `before` and
 * `after` are the beats of sound found before 0 and past `length` (0 when none), snapped outward to `grid`;
 * the left side never goes before the song's start.
 */
export function growth(before: number, after: number, regionStart: number, grid = 0.25): { left: number; right: number } {
  const snapUp = (x: number) => (x > 1e-6 ? Math.ceil(x / grid - 1e-6) * grid : 0);
  return { left: Math.min(snapUp(before), Math.max(0, regionStart)), right: snapUp(after) };
}

/** Click on a take's lane at `beat`: the segment there (between two cuts) now plays from that take. */
export function pickSegment(segments: CompSegment[], beat: number, takeId: string): CompSegment[] {
  const s = segments.find((x) => beat >= x.from_beat && beat < x.to_beat);
  return s ? paintSegment(segments, s.from_beat, s.to_beat, takeId) : segments.map((x) => ({ ...x }));
}

/** Cut the comp at `beat` without changing what plays (Cubase's cut on the lanes): two segments from one. */
export function cutSegment(segments: CompSegment[], beat: number): CompSegment[] {
  return segments.flatMap((s) => (beat > s.from_beat + 1e-6 && beat < s.to_beat - 1e-6 ? [{ ...s, to_beat: beat }, { ...s, from_beat: beat }] : [{ ...s }]));
}

/** The comp's cuts that can be moved: the beats where one segment ends and the next one starts (issue #50). */
export const compCuts = (segments: CompSegment[]): number[] =>
  segments.flatMap((s, k) => (k > 0 && Math.abs(segments[k - 1].to_beat - s.from_beat) < 1e-6 ? [s.from_beat] : []));

/** The cut at `at` moved to `to` (issue #50), on every lane at once: kept `min` beats inside its two segments. */
export function moveCut(segments: CompSegment[], at: number, to: number, min = 1 / 64): CompSegment[] {
  const i = segments.findIndex((s, k) => k > 0 && Math.abs(s.from_beat - at) < 1e-6 && Math.abs(segments[k - 1].to_beat - at) < 1e-6);
  if (i < 0) return segments.map((s) => ({ ...s }));
  const x = Math.min(segments[i].to_beat - min, Math.max(segments[i - 1].from_beat + min, to));
  return segments.map((s, k) => (k === i - 1 ? { ...s, to_beat: x } : k === i ? { ...s, from_beat: x } : { ...s }));
}

/** A take's audio shifted by `beats` on the timeline (issue #46): later for beats > 0. Its start may come before the file's. */
export const shiftedOffset = (offset: number, beats: number, bpm: number) => +(offset - (beats * 60) / bpm).toFixed(6);

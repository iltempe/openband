// Live input: musical typing (computer keyboard), Web MIDI, and recording into regions.
import { routeMidi, type MidiSource } from './midiRouting';
import { create } from 'zustand';
import { setMidiInputs, useDevices } from './firstRun';
import { nativeHooks } from './audio/native';
import type { Note } from './types';
import { BEATS_PER_BAR, drumPitchFromMidi, uid } from './music';
import { engine } from './audio/engine';
import { getTrack, makeTrack, useStore } from './store';
import { t } from './i18n';
import { PhraseSegmenter } from './phrases';
import { emitStudioEvent } from './events';
import { takesFromPasses, type PassNote } from './takes';
import { beginFlubTake, bindPendingFlubs, flushPendingFlubs, onControlChange } from './flubLive';
import { voiceCC } from './voice/control';

/** Musical typing layout, semitone offsets from the current octave's C. */
export const TYPING_KEYS: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17,
};
/** On drum tracks the home row plays kit pieces. */
export const DRUM_TYPING_KEYS: Record<string, number> = {
  a: 36, s: 38, d: 39, f: 42, g: 46, h: 45, j: 48, k: 50, l: 49, ';': 51, w: 37,
};

export const useLive = create<{ active: number[] }>(() => ({ active: [] }));

const st = () => useStore.getState();

// ---------- recording ----------

interface Rec {
  trackId: string;
  pending: Map<number, { start: number; velocity: number; pass: number }>;
  notes: PassNote[];
  /** Loop passes so far (cycle recording makes one take per pass). */
  pass: number;
  lastPos: number;
  watch: ReturnType<typeof setInterval>;
}
let rec: Rec | null = null;

function loopLen() {
  const l = st().project.loop;
  return l.enabled ? l.end - l.start : 0;
}

export async function startRecording() {
  const s = st();
  let track = getTrack(s.project, s.selectedTrackId);
  // MIDI can't be recorded onto an audio track: record into a new instrument track instead.
  if (!track || track.kind === 'audio' || track.kind === 'bus') {
    track = makeTrack(s.project, 'instrument');
    const t = track;
    s.commit((d) => void d.tracks.push(t));
    s.set({ selectedTrackId: t.id });
  }
  const r: Rec = { trackId: track.id, pending: new Map(), notes: [], pass: 0, lastPos: engine.position, watch: 0 as unknown as ReturnType<typeof setInterval> };
  // The transport jumping back means the cycle started over: a new pass.
  r.watch = setInterval(() => {
    const pos = engine.position;
    if (loopLen() && pos < r.lastPos - 0.5) r.pass++;
    r.lastPos = pos;
  }, 20);
  rec = r;
  beginFlubTake({ trackId: track.id, pass: () => r.pass });
  s.set({ isRecording: true, keyboardOpen: true });
  if (!engine.playing) {
    await engine.play();
    s.set({ isPlaying: true });
  }
  s.notify(t('rec.start', { name: track.name }));
}

export function stopRecording() {
  if (!rec) return;
  const r = rec;
  rec = null;
  clearInterval(r.watch);
  const now = engine.heardPosition;
  for (const [pitch, p] of r.pending) r.notes.push({ ...finishNote(pitch, p.start, p.velocity, now), pass: p.pass });
  st().set({ isRecording: false });
  if (!r.notes.length) return void flushPendingFlubs();
  const loop = st().project.loop;
  if (loopLen() && new Set(r.notes.map((n) => n.pass)).size > 1) {
    // Cycle recording: one region over the cycle, one take per pass, the last one active.
    const takes = takesFromPasses(r.notes, loop.start, loopLen(), Date.now(), () => uid('take'));
    const last = takes[takes.length - 1];
    const region = { id: uid('rgn'), trackId: r.trackId, name: t('rec.region'), start: loop.start, length: loopLen(), notes: last.notes.map((n) => ({ ...n })), takes, activeTakeId: last.id };
    // takesFromPasses makes one take per pass with notes, in pass order.
    const passes = [...new Set(r.notes.map((n) => n.pass))].sort((a, b) => a - b);
    st().commit((d) => {
      d.regions.push(region);
      bindPendingFlubs(d, region, (pass) => takes[passes.indexOf(pass)]);
    });
    st().selectRegion(region);
    st().notify(t('rec.takes', { n: takes.length }));
    emitStudioEvent({ kind: 'region_recorded', region_id: region.id });
    return;
  }
  const startBar = Math.floor(Math.min(...r.notes.map((n) => n.start)) / BEATS_PER_BAR) * BEATS_PER_BAR;
  const end = Math.max(...r.notes.map((n) => n.start + n.duration));
  const length = Math.max(BEATS_PER_BAR, Math.ceil((end - startBar) / BEATS_PER_BAR) * BEATS_PER_BAR);
  const region = {
    id: uid('rgn'),
    trackId: r.trackId,
    name: t('rec.region'),
    start: startBar,
    length,
    notes: r.notes.map(({ pass: _, ...n }) => ({ ...n, start: n.start - startBar })),
  };
  st().commit((d) => {
    d.regions.push(region);
    bindPendingFlubs(d, region);
  });
  st().selectRegion(region);
  st().notify(t('rec.done', { n: r.notes.length }));
  emitStudioEvent({ kind: 'region_recorded', region_id: region.id });
}

function finishNote(pitch: number, start: number, velocity: number, end: number): Note {
  let e = end;
  if (e < start && loopLen()) e += loopLen();
  return { id: uid('n'), pitch, start, duration: Math.max(0.125, e - start), velocity };
}

// ---------- live notes ----------

// ---------- phrases for the AI ----------

const phrases = new PhraseSegmenter();
/** Monotonic clock in beats: keeps running when the transport loops or is stopped. */
const phraseClock = () => ((performance.now() / 1000) * st().project.bpm) / 60;
let phraseTimer: ReturnType<typeof setInterval> | undefined;
let phraseTrack: string | null = null;

function watchPhrase() {
  if (phraseTimer) return;
  phraseTimer = setInterval(() => {
    const p = phrases.poll(phraseClock());
    if (!p) return;
    clearInterval(phraseTimer);
    phraseTimer = undefined;
    if (phraseTrack) emitStudioEvent({ kind: 'phrase', track_id: phraseTrack, ...p });
  }, 250);
}

/** Which tracks each held note sounds on, so its note-off reaches the same ones (by channel and pitch). */
const held = new Map<string, string[]>();
const heldKey = (pitch: number, src?: MidiSource) => `${src?.device ?? ''}|${src?.channel ?? 0}|${pitch}`;

/** Issue #25: a MIDI keyboard on a drum track plays the kit through the drum map (chromatic from C1, or GM). */
function devicePitch(pitch: number, targets: string[], src?: MidiSource) {
  if (!src?.hardware) return pitch;
  const track = getTrack(st().project, targets[0]);
  return track?.kind === 'drums' ? drumPitchFromMidi(pitch) : pitch;
}

/** A note played live: from a MIDI device (src: its channel, its name) or the computer keyboard. */
export function liveNoteOn(devPitch: number, velocity = st().velocity, src?: MidiSource) {
  const s = st();
  const targets = src ? routeMidi(s.project.tracks, s.selectedTrackId, src) : [s.selectedTrackId ?? s.project.tracks[0]?.id].filter((x): x is string => !!x);
  if (!targets.length) return;
  const pitch = devicePitch(devPitch, targets, src);
  held.set(heldKey(devPitch, src), targets);
  const trackId = targets[0];
  phraseTrack = trackId;
  phrases.noteOn(pitch, velocity, phraseClock(), engine.heardPosition);
  watchPhrase();
  if (!engine.contextRunning) void engine.unlock();
  for (const id of targets) engine.noteOn(id, pitch, velocity);
  useLive.setState((s) => ({ active: [...s.active.filter((p) => p !== pitch), pitch] }));
  if (rec && targets.includes(rec.trackId)) rec.pending.set(pitch, { start: engine.heardPosition, velocity, pass: rec.pass });
}

export function liveNoteOff(devPitch: number, src?: MidiSource) {
  const key = heldKey(devPitch, src);
  const targets = held.get(key) ?? [st().selectedTrackId ?? st().project.tracks[0]?.id].filter((x): x is string => !!x);
  held.delete(key);
  const pitch = devicePitch(devPitch, targets, src);
  for (const id of targets) engine.noteOff(id, pitch);
  phrases.noteOff(pitch, phraseClock());
  useLive.setState((s) => ({ active: s.active.filter((p) => p !== pitch) }));
  const p = rec?.pending.get(pitch);
  if (rec && p) {
    rec.pending.delete(pitch);
    rec.notes.push({ ...finishNote(pitch, p.start, p.velocity, engine.heardPosition), pass: p.pass });
  }
}

export function typingPitch(key: string): number | undefined {
  const s = st();
  const track = getTrack(s.project, s.selectedTrackId);
  if (track?.kind === 'drums') return DRUM_TYPING_KEYS[key];
  const off = TYPING_KEYS[key];
  return off === undefined ? undefined : (s.octave + 1) * 12 + off;
}

// ---------- MIDI from plugins (issue #9) ----------

/**
 * What a native MIDI effect played (an orchestrator such as Texturium, an arpeggiator): its notes go to the
 * tracks that listen to its channels — by the plugin's name as device, or any device — never back to its
 * own track, and nowhere if no track listens. Its name becomes a MIDI source to pick in MIDI in.
 */
nativeHooks.onMidi = (key, name, events) => {
  const own = key.split(':')[0];
  const names = useDevices.getState().midiInputs;
  if (!names.includes(name)) setMidiInputs([...names, name]);
  for (const e of events) {
    const cmd = e.status & 0xf0;
    const src = { channel: (e.status & 0x0f) + 1, device: name, exclude: own, fallback: false };
    if (cmd === 0x90 && e.data2 > 0) liveNoteOn(e.data1, e.data2 / 127, src);
    else if (cmd === 0x80 || (cmd === 0x90 && e.data2 === 0)) liveNoteOff(e.data1, src);
  }
};

// ---------- Web MIDI ----------

export function initMidi() {
  const nav = navigator as Navigator & { requestMIDIAccess?: () => Promise<MIDIAccess> };
  if (!nav.requestMIDIAccess) return;
  nav
    .requestMIDIAccess()
    .then((access) => {
      const bind = () =>
        access.inputs.forEach((input) => {
          input.onmidimessage = (e) => {
            const [status, d1, d2] = e.data ?? [];
            const cmd = status & 0xf0;
            const src = { channel: (status & 0x0f) + 1, device: input.name ?? undefined, hardware: true };
            if (cmd === 0x90 && d2 > 0) liveNoteOn(d1, d2 / 127, src);
            else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) liveNoteOff(d1, src);
            // A pedal (CC64 by default, or the one learned) marks a flub while recording.
            // A pedal held to talk (G4) is the voice's; otherwise the flub pedal's (F18).
            else if (cmd === 0xb0 && !voiceCC(d1, d2)) onControlChange(d1, d2);
          };
        });
      const list = () => setMidiInputs([...access.inputs.values()].map((i) => i.name ?? 'MIDI input'));
      bind();
      list();
      access.onstatechange = () => (bind(), list());
    })
    .catch(() => {
      /* MIDI permission denied — musical typing still works */
    });
}

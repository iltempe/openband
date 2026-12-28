// Input monitoring (issue #58, as in Cubase and BandLab): an audio track's input heard live through the
// track itself — its effects (amp, EQ, compressor, plugins), fader, pan and sends — whether recording or not.
// A track is monitored when its 🎧 button is on, or when it is armed and "monitor armed tracks" is on.
// Listening only: the monitored signal never reaches a recording, and exports render without it.
import * as Tone from 'tone';
import { engine } from './audio/engine';
import { useStore } from './store';
import { deviceOf, listInputs, useRecSetup, type RecSetup } from './recording';
import { monitorLatency } from './punch';
import { t } from './i18n';

/** Which tracks are heard from their input, and on which channel of which device (pure, for the tests). */
export function monitoredTracks(
  s: Pick<RecSetup, 'monitor' | 'monitorTracks' | 'armed' | 'trackDevice' | 'deviceId'>,
  audioTrackIds: string[],
  recording: string[] = [],
): { trackId: string; deviceId: string | null; channel: number }[] {
  return audioTrackIds
    .filter((id) => s.monitorTracks[id] ?? (s.monitor && (s.armed[id] !== undefined || recording.includes(id))))
    .map((id) => ({ trackId: id, deviceId: deviceOf(s, id), channel: s.armed[id] ?? 0 }));
}

interface Input {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  splitter: ChannelSplitterNode;
  channels: number;
}
interface Tap {
  key: string;
  gain: GainNode;
  target: Tone.ToneAudioNode;
}

const inputs = new Map<string, Promise<Input | null>>();
const taps = new Map<string, Tap>();
let recordingIds: string[] = [];
let warned = false;
let syncing: Promise<void> = Promise.resolve();

const devKey = (id: string | null) => id ?? '';
const level = () => 10 ** ((useRecSetup.getState().monitorDb ?? 0) / 20);
const raw = () => Tone.getContext().rawContext as unknown as AudioContext;

function openInput(deviceId: string | null, channels: number): Promise<Input | null> {
  const k = devKey(deviceId);
  const have = inputs.get(k);
  if (have) return have;
  const p = (async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: { ideal: channels }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      void listInputs();
      const ctx = raw();
      const source = ctx.createMediaStreamSource(stream);
      const n = Math.max(1, source.channelCount, channels);
      const splitter = ctx.createChannelSplitter(n);
      source.connect(splitter);
      return { stream, source, splitter, channels: n };
    } catch (e) {
      inputs.delete(k);
      useStore.getState().notify(`${t('rec.monitorFailed')}: ${(e as Error).message}`);
      return null;
    }
  })();
  inputs.set(k, p);
  return p;
}

async function closeInput(k: string) {
  const i = await inputs.get(k);
  inputs.delete(k);
  if (!i) return;
  i.stream.getTracks().forEach((tr) => tr.stop());
  i.source.disconnect();
  i.splitter.disconnect();
}

async function apply() {
  const st = useStore.getState();
  const audio = st.project.tracks.filter((x) => x.kind === 'audio').map((x) => x.id);
  const want = monitoredTracks(useRecSetup.getState(), audio, recordingIds);
  const wantKeys = new Set(want.map((w) => `${w.trackId}|${devKey(w.deviceId)}|${w.channel}`));
  // Taps no longer wanted (or whose device or channel changed) go first.
  for (const [trackId, tap] of taps) {
    const target = engine.trackInput(trackId);
    if (!wantKeys.has(tap.key) || target !== tap.target) {
      tap.gain.disconnect();
      taps.delete(trackId);
    }
  }
  for (const w of want) {
    const key = `${w.trackId}|${devKey(w.deviceId)}|${w.channel}`;
    if (taps.get(w.trackId)?.key === key) continue;
    const target = engine.trackInput(w.trackId);
    if (!target) continue;
    const input = await openInput(w.deviceId, w.channel + 1);
    if (!input) continue;
    await Tone.start().catch(() => null);
    const gain = raw().createGain();
    gain.gain.value = level();
    input.splitter.connect(gain, Math.min(w.channel, input.channels - 1));
    Tone.connect(gain, target);
    taps.set(w.trackId, { key, gain, target });
    if (!warned) {
      warned = true;
      const lat = monitorLatency(raw().baseLatency || 0, raw().outputLatency || 0);
      if (lat.noticeable) useStore.getState().notify(t('rec.monitorLatency', { ms: lat.ms }));
    }
  }
  // Devices no track listens to any more are closed (the browser's "microphone in use" goes away).
  const used = new Set(want.map((w) => devKey(w.deviceId)));
  for (const k of [...inputs.keys()]) if (!used.has(k)) await closeInput(k);
}

/** Bring the live inputs in line with the setup (serialised: one sync at a time). */
export function syncInputMonitor(): Promise<void> {
  syncing = syncing.then(apply).catch(() => undefined);
  return syncing;
}

/** While recording: the tracks recorded are heard too when monitoring is on, armed or not. */
export function monitorWhileRecording(trackIds: string[]) {
  recordingIds = trackIds;
  void syncInputMonitor();
}

/** Whether a track is heard from its input now. */
export const isMonitored = (s: Pick<RecSetup, 'monitor' | 'monitorTracks' | 'armed'>, trackId: string) => s.monitorTracks[trackId] ?? (s.monitor && s.armed[trackId] !== undefined);

/** The 🎧 button of a track: hear its input (through its effects), armed or not. */
export function setTrackMonitor(trackId: string, on: boolean) {
  const s = useRecSetup.getState();
  const monitorTracks = { ...s.monitorTracks };
  delete monitorTracks[trackId];
  // On or off by hand; when that is what "monitor armed tracks" gives anyway, the track just follows it.
  if (isMonitored({ ...s, monitorTracks }, trackId) !== on) monitorTracks[trackId] = on;
  useRecSetup.setState({ monitorTracks });
}

let started = false;
/** Follow the setup, the tracks (created, deleted, rebuilt) and the headphone level. */
export function initInputMonitor() {
  if (started || typeof navigator === 'undefined' || !navigator.mediaDevices) return;
  started = true;
  let last = '';
  useRecSetup.subscribe((s) => {
    const sig = JSON.stringify([s.monitor, s.monitorTracks, s.armed, s.trackDevice, s.deviceId]);
    if (sig !== last) {
      last = sig;
      void syncInputMonitor();
    }
    const g = level();
    for (const tap of taps.values()) tap.gain.gain.setTargetAtTime(g, raw().currentTime, 0.02);
  });
  let tracks = useStore.getState().project.tracks;
  useStore.subscribe((s) => {
    if (s.project.tracks === tracks) return;
    tracks = s.project.tracks;
    // The engine builds a new track's channel when it syncs the project: tap it on the next frame.
    if (taps.size || Object.keys(useRecSetup.getState().monitorTracks).length || useRecSetup.getState().monitor) setTimeout(() => void syncInputMonitor(), 50);
  });
}

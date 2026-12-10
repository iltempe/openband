import { useDevices } from '../firstRun';
import { runCommand } from '../commands';
import { useEffect, type CSSProperties } from 'react';
import type { Track } from '../types';
import { getTrack, useStore } from '../store';
import { PRESETS, customInstruments, findInstrument } from '../audio/instruments';
import { Knob } from './Knob';
import { faderToVolume, volumeToFader } from '../music';
import * as I from './Icons';
import { InstrumentEditor } from './ImportUI';
import { SynthEditor } from './SynthEditor';
import { ToneMatch } from './MatchSound';
import { openPluginBrowser } from './Plugins';
import { categoryLabel, presetDescription, useT } from '../i18n';
import { setLowLatency, useLowLatency } from '../lowLatency';
import { desktopNative, useNativeStatus } from '../audio/native';
import { engine } from '../audio/engine';
import { armTrack, listInputs, useMic, useRecSetup } from '../recording';
import { followsTempo, outOfSync } from '../audio/clipEdit';
import { toggleRecord } from './Toolbar';

/** Low-latency monitoring (G8.7): on for the selected track's native instrument, with what it measures. */
function LowLatency({ trackId }: { trackId: string }) {
  const t = useT();
  const { enabled, trackId: on, info, error } = useLowLatency();
  const heard = useNativeStatus((s) => s[`${trackId}:instrument`]?.heard);
  if (!desktopNative()?.monitor) return null;
  const active = on === trackId && info;
  const ms = (frames: number) => ((frames / engine.sampleRateNow()) * 1000).toFixed(1);
  return (
    <div className={`low-latency${active ? ' on' : ''}`}>
      <label className="row">
        <input type="checkbox" checked={enabled} onChange={(e) => setLowLatency(e.target.checked)} />
        <span>{t('ll.toggle')}</span>
      </label>
      <div className="inst-note">
        {active
          ? t('ll.on', { buffer: ms((info.period ?? 128) * (info.periods ?? 2)), device: info.device ?? '' }) + (heard ? ' ' + t('ll.heard', { ms: ms(heard) }) : '')
          : error
            ? t('ll.error', { error })
            : t('ll.off')}
      </div>
    </div>
  );
}

export function useTrackUpdater(trackId: string) {
  const commit = useStore((s) => s.commit);
  return (fn: (t: Track) => void, history = false) => commit((d) => fn(d.tracks.find((t) => t.id === trackId)!), { history });
}

export function SmartControls() {
  const project = useStore((s) => s.project);
  const track = getTrack(project, useStore((s) => s.selectedTrackId));
  const t = useT();
  if (!track) {
    return (
      <div className="panel-empty">
        <I.Sliders width={28} height={28} />
        <p>{t('sc.empty')}</p>
      </div>
    );
  }
  return <TrackControls track={track} />;
}

function TrackControls({ track }: { track: Track }) {
  const update = useTrackUpdater(track.id);
  const checkpoint = useStore((s) => s.checkpoint);
  const preset = findInstrument(track.instrument);
  const t = useT();
  useStore((s) => s.project.instruments);
  const siblings = [...customInstruments().map((c) => findInstrument(c.id)!), ...PRESETS].filter((p) => p.kind === track.kind);
  const audio = track.kind === 'audio';

  return (
    <div className="smart" style={{ '--track': track.color } as CSSProperties}>
      <div className="smart-card">
        <div className="smart-art">{track.kind === 'drums' ? <I.DrumIcon width={44} height={44} /> : audio ? <I.Wave width={44} height={44} /> : <I.KeysIcon width={44} height={44} />}</div>
        <div className="smart-info">
          <div className="smart-kicker">{audio ? t('audio.track') : preset && categoryLabel(preset.category)}</div>
          {audio ? (
            <div className="smart-preset static">{track.name}</div>
          ) : (
          <select
            className="smart-preset"
            value={track.instrument}
            onChange={(e) =>
              update((t) => {
                t.instrument = e.target.value;
                t.cutoff = findInstrument(e.target.value)!.cutoff;
                // Another synth: the parameters were the old one's.
                delete t.synthParams;
              }, true)
            }
          >
            {siblings.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          )}
          <div className="smart-desc">{audio ? t('audio.trackDesc') : preset && (preset.custom ? preset.description : presetDescription(preset))}</div>
          {!audio && <MidiInRow track={track} />}
          {audio && <AudioInRow track={track} />}
        </div>
      </div>
      <div className="smart-knobs">
        <Knob label={t('sc.volume')} value={volumeToFader(track.volume)} defaultValue={0.75} onStart={checkpoint} onChange={(v) => update((t) => void (t.volume = faderToVolume(v)))} format={(v) => (v <= 0.001 ? '−∞' : `${(20 * Math.log10(faderToVolume(v) / 0.8)).toFixed(1)} dB`)} size={64} />
        <Knob label={t('sc.pan')} value={track.pan} min={-1} max={1} defaultValue={0} bipolar onStart={checkpoint} onChange={(v) => update((t) => void (t.pan = v))} format={(v) => (Math.abs(v) < 0.02 ? 'C' : v < 0 ? `L${Math.round(-v * 50)}` : `R${Math.round(v * 50)}`)} size={64} />
        <Knob label={t('sc.brightness')} value={track.cutoff} defaultValue={preset?.cutoff ?? 0.8} color="#fbbf24" onStart={checkpoint} onChange={(v) => update((t) => void (t.cutoff = v))} size={64} />
        <Knob label={t('sc.reverb')} value={track.reverb} defaultValue={0.2} color="#a78bfa" onStart={checkpoint} onChange={(v) => update((t) => void (t.reverb = v))} size={64} />
        <Knob label={t('sc.echo')} value={track.delay} defaultValue={0} color="#22d3ee" onStart={checkpoint} onChange={(v) => update((t) => void (t.delay = v))} size={64} />
      </div>
      {preset?.custom?.source === 'wam' || preset?.custom?.source === 'native' ? (
        <div className="inst-editor">
          <div className="inst-head">
            <span className="smart-kicker">{preset.custom.source === 'native' ? (preset.custom.format ?? 'native').toUpperCase() : 'WAM'}</span>
          </div>
          <div className="inst-note">{preset.custom.source === 'native' ? t('nat.instrumentNote') : t('plug.instrumentNote')}</div>
          {preset.custom.source === 'native' && <LowLatency trackId={track.id} />}
          <div className="row">
            <button className="btn primary" onClick={() => useStore.getState().set({ pluginWindow: { trackId: track.id, slotId: null } })}>
              <I.Fx width={14} height={14} /> {t('plug.open')}
            </button>
            <button className="btn" onClick={() => openPluginBrowser('instrument', track.id)}>
              {t('plug.change')}
            </button>
          </div>
        </div>
      ) : preset?.custom ? (
        <InstrumentEditor inst={preset.custom} track={track} />
      ) : (
        (track.kind === 'instrument' && <SynthEditor track={track} />) || (track.kind === 'audio' && <ToneMatch track={track} />)
      )}
    </div>
  );
}

/** Which live MIDI this track plays (issue #9): the selected track's, or one channel (of one device). */
/**
 * An audio track's input (issue #11): the device, which of its inputs, record-enable and a record button,
 * as on a channel strip. Recording goes onto this track: again where a clip starts, it becomes a new take.
 */
function AudioInRow({ track }: { track: Track }) {
  const t = useT();
  const setup = useRecSetup();
  const mic = useMic((m) => m.state);
  const ch = setup.armed[track.id];
  useEffect(() => {
    void listInputs();
  }, []);
  const record = () => {
    useStore.getState().set({ selectedTrackId: track.id });
    void toggleRecord();
  };
  return (
    <div className="audio-in">
      <label className="midi-in">
        <span>{t('rec.input')}</span>
        <select value={setup.deviceId ?? ''} onChange={(e) => useRecSetup.setState({ deviceId: e.target.value || null })}>
          <option value="">{t('rec.defaultInput')}</option>
          {setup.devices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
        <select value={ch ?? 0} onChange={(e) => armTrack(track.id, Number(e.target.value))} title={t('rec.channelHint')}>
          {Array.from({ length: 8 }, (_, i) => (
            <option key={i} value={i}>
              {t('rec.inputN', { n: i + 1 })}
            </option>
          ))}
        </select>
      </label>
      <div className="audio-in-btns">
        <button className={`mini arm ${ch !== undefined ? 'on' : ''}`} onClick={() => armTrack(track.id, ch !== undefined ? null : 0)} title={t('rec.arm')}>
          ● {t('rec.armShort')}
        </button>
        <button className={`mini ${setup.monitor ? 'on' : ''}`} onClick={() => useRecSetup.setState({ monitor: !setup.monitor })} title={t('rec.monitorHint')}>
          🎧 {t('rec.monitorShort')}
        </button>
        <SyncToggle trackId={track.id} />
        <button className={`btn rec-here ${mic === 'recording' || mic === 'countin' ? 'on' : ''}`} onClick={record}>
          {mic === 'recording' || mic === 'countin' ? `■ ${t('rec.stop')}` : `● ${t('rec.here')}`}
        </button>
      </div>
    </div>
  );
}

/** Follow the song tempo (issue #19): the track's clips stretch to it from the tempo they were made at. */
function SyncToggle({ trackId }: { trackId: string }) {
  const t = useT();
  const on = useStore((s) => followsTempo(s.project, trackId));
  const off = useStore((s) => outOfSync(s.project, trackId));
  return (
    <button className={`mini ${on ? 'on' : ''} ${off ? 'lit' : ''}`} onClick={() => void runCommand('update_track', { track_id: trackId, follow_tempo: !on }, 'ui').catch((e) => useStore.getState().notify((e as Error).message))} title={on ? t('sync.onHint') : off ? t('sync.offHint', { n: off }) : t('sync.hint')}>
      ⇄ {t('sync.label')}
    </button>
  );
}

function MidiInRow({ track }: { track: Track }) {
  const t = useT();
  const inputs = useDevices((d) => d.midiInputs);
  const set = (channel: number | null, device?: string) => void runCommand('set_track_midi_input', { track_id: track.id, channel, ...(device ? { device } : {}) }, 'ui').catch((e) => useStore.getState().notify((e as Error).message));
  return (
    <label className="midi-in">
      <span>{t('mi.label')}</span>
      <select value={track.midiIn?.channel ?? 0} onChange={(e) => set(Number(e.target.value) || null, track.midiIn?.device)} title={t('mi.hint')}>
        <option value={0}>{t('mi.follow')}</option>
        {Array.from({ length: 16 }, (_, i) => (
          <option key={i} value={i + 1}>
            {t('mi.channel', { n: i + 1 })}
          </option>
        ))}
      </select>
      {track.midiIn && (
        <select value={track.midiIn.device ?? ''} onChange={(e) => set(track.midiIn!.channel, e.target.value || undefined)}>
          <option value="">{t('mi.anyDevice')}</option>
          {[...new Set([...inputs, ...(track.midiIn.device ? [track.midiIn.device] : [])])].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      )}
    </label>
  );
}

// Audio & MIDI (issue #6): the latency you hear, how low the studio asks the system to go, the MIDI inputs.
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { useT } from '../i18n';
import { useStore } from '../store';
import { runCommand } from '../commands';
import { useDevices, measureLatency } from '../firstRun';
import { LATENCY_KEY, LATENCY_MODES, latencyMode, SAMPLE_RATE_KEY, SAMPLE_RATES, sampleRatePref, type LatencyMode, type SampleRatePref } from '../audio/context';
import { studioRate } from '../audio/rate';
import { DRUM_MIDI_MAP_KEY, drumMidiMap, type DrumMidiMap } from '../music';

export const useAudioSettings = create<{ open: boolean }>(() => ({ open: false }));
export const openAudioSettings = () => useAudioSettings.setState({ open: true });

export function AudioSettings() {
  const t = useT();
  const open = useAudioSettings((s) => s.open);
  const { midiInputs, latencyMs } = useDevices();
  const [mode, setMode] = useState<LatencyMode>(latencyMode);
  const [rate, setRate] = useState<SampleRatePref>(sampleRatePref);
  const [drumMap, setDrumMap] = useState<DrumMidiMap>(drumMidiMap);
  useEffect(() => {
    if (open) measureLatency();
  }, [open]);
  if (!open) return null;
  const close = () => useAudioSettings.setState({ open: false });
  const apply = () => {
    try {
      localStorage.setItem(LATENCY_KEY, mode);
      if (rate === 'auto') localStorage.removeItem(SAMPLE_RATE_KEY);
      else localStorage.setItem(SAMPLE_RATE_KEY, String(rate));
    } catch {
      // private mode: only for this session
    }
    // A new latency or rate needs a new audio context: reload (the song is autosaved).
    location.reload();
  };
  return (
    <div className="modal-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wav-export" role="dialog" aria-label={t('au.title')}>
        <div className="modal-head">
          <div className="lib-title">{t('au.title')}</div>
        </div>
        <div className="wav-export-body">
          <p className="au-latency">
            {t('au.now')} <b>{latencyMs !== null ? `${latencyMs} ms` : '—'}</b>
          </p>
          <label className="mic-row">
            <span>{t('au.mode')}</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as LatencyMode)}>
              {LATENCY_MODES.map((m) => (
                <option key={m} value={m}>
                  {t(`au.m.${m}` as never)}
                </option>
              ))}
            </select>
          </label>
          <p className="ca-note">{t('au.modeHint')}</p>
          <label className="mic-row">
            <span>{t('au.rate')}</span>
            <select className="au-rate" value={String(rate)} onChange={(e) => setRate(e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as SampleRatePref))}>
              {SAMPLE_RATES.map((r) => (
                <option key={r} value={String(r)}>
                  {r === 'auto' ? t('au.rateAuto') : `${(r / 1000).toFixed(1).replace(/\.0$/, '')} kHz`}
                </option>
              ))}
            </select>
          </label>
          <p className="ca-note">
            {t('au.rateNow', { hz: studioRate() })} {t('au.rateHint')}
          </p>
          <h4 className="au-h">{t('au.midi')}</h4>
          <ul className="au-midi">{midiInputs.length ? midiInputs.map((n) => <li key={n}>🎹 {n}</li>) : <li className="ca-note">{t('au.noMidi')}</li>}</ul>
          <label className="mic-row">
            <span>{t('au.drumMap')}</span>
            <select
              className="au-drum-map"
              value={drumMap}
              onChange={(e) => {
                const v = e.target.value as DrumMidiMap;
                setDrumMap(v);
                try {
                  localStorage.setItem(DRUM_MIDI_MAP_KEY, v);
                } catch {
                  // private mode: the default stays
                }
              }}
            >
              <option value="chromatic">{t('au.drumChromatic')}</option>
              <option value="gm">{t('au.drumGm')}</option>
            </select>
          </label>
          <p className="ca-note">{t('au.drumMapHint')}</p>
          <p className="ca-note">{t('au.channelsHint')}</p>
          <div className="row left">
            <button className="btn" onClick={() => void runCommand('map_midi_channels', {}, 'ui').then((r) => useStore.getState().notify(t('au.mapped', { n: (r as { tracks: unknown[] }).tracks.length })))}>
              {t('au.map')}
            </button>
            <button className="mini" onClick={() => void runCommand('map_midi_channels', { clear: true }, 'ui')}>
              {t('au.unmap')}
            </button>
          </div>
          <p className="ca-note">{t('au.linux')}</p>
          <div className="row">
            <button className="btn" onClick={close}>
              {t('pub.cancel')}
            </button>
            <button className="btn primary" onClick={apply} disabled={mode === latencyMode() && rate === sampleRatePref()}>
              {t('au.apply')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, type CSSProperties } from 'react';
import { MasterChainPanel } from './MasterChain';
import { RoleSelect } from './Pilot';
import type { Track } from '../types';
import { makeTrack, useStore } from '../store';
import { implied, wouldLoop } from '../routing';
import { engine } from '../audio/engine';
import { revealIn, useFrame } from '../hooks';
import { Knob } from './Knob';
import { useTrackUpdater } from './SmartControls';
import { runAnalysis } from './AnalysisPanel';
import { useT } from '../i18n';
import { faderToVolume, volumeToFader } from '../music';
import { ReferenceStrip } from './Reference';
import { readMeter, resetMeters } from '../audio/meters';
import { TARGETS, targetStatus } from '../analysis/liveLoudness';
import { currentTarget, setMonitoring, useMonitoring } from '../monitoring';

/** Volume (0.8 = 0 dB, 1.6 = +6 dB) as dB, for the readout above the fader. */
export const faderDb = (v: number) => (v <= 0.0005 ? '−∞' : `${(20 * Math.log10(v / 0.8)).toFixed(1)}`.replace('-', '−'));

const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : '–');

/** Live LUFS of the master (momentary, short-term, integrated, true peak) against a target, plus Mono and Dim. */
function LoudnessPanel() {
  const t = useT();
  const mon = useMonitoring();
  const refs = { m: useRef<HTMLSpanElement>(null), s: useRef<HTMLSpanElement>(null), i: useRef<HTMLSpanElement>(null), tp: useRef<HTMLSpanElement>(null), dot: useRef<HTMLSpanElement>(null) };
  let last = 0;
  useFrame(() => {
    const now = performance.now();
    if (now - last < 100) return;
    last = now;
    const r = readMeter('master');
    if (refs.m.current) refs.m.current.textContent = fmt(r.momentary);
    if (refs.s.current) refs.s.current.textContent = fmt(r.shortTerm);
    if (refs.i.current) refs.i.current.textContent = fmt(r.integrated);
    if (refs.tp.current) refs.tp.current.textContent = fmt(r.truePeakMax);
    if (refs.dot.current) refs.dot.current.dataset.status = targetStatus(Number.isFinite(r.shortTerm) ? r.shortTerm : r.momentary, r.truePeakMax, currentTarget());
  });
  return (
    <div className="loudness-panel">
      <div className="lp-head">
        <span className="lp-dot" ref={refs.dot} data-status="idle" />
        <select value={mon.target} onChange={(e) => setMonitoring({ target: e.target.value as typeof mon.target })} title={t('mon.target')}>
          {TARGETS.map((x) => (
            <option key={x.id} value={x.id}>
              {t(`mon.t.${x.id}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="lp-grid">
        <span>{t('mon.m')}</span>
        <span ref={refs.m}>–</span>
        <span>{t('mon.s')}</span>
        <span ref={refs.s}>–</span>
        <span>{t('mon.i')}</span>
        <span ref={refs.i}>–</span>
        <span>{t('mon.tp')}</span>
        <span ref={refs.tp}>–</span>
      </div>
      <div className="lp-btns">
        <button className={`mini ${mon.mono ? 'on' : ''}`} onClick={() => setMonitoring({ mono: !mon.mono })} title={t('mon.monoTitle')}>
          {t('mon.mono')}
        </button>
        <button className={`mini ${mon.dim ? 'on' : ''}`} onClick={() => setMonitoring({ dim: !mon.dim })} title={t('mon.dimTitle')}>
          {t('mon.dim')}
        </button>
        <button className="mini" onClick={resetMeters}>
          {t('mon.reset')}
        </button>
      </div>
    </div>
  );
}

function Meter({ id }: { id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useFrame(() => {
    const db = engine.level(id);
    const v = db === -Infinity ? 0 : Math.max(0, Math.min(1, (db + 60) / 66));
    ref.current?.style.setProperty('--level', String(v));
  });
  return (
    <div className="meter" ref={ref}>
      <div className="meter-fill" />
    </div>
  );
}

/** Where the strip goes (issue #16): the master or a bus — busses that would loop are left out. */
function OutputSelect({ track }: { track: Track }) {
  const tracks = useStore((s) => s.project.tracks);
  const update = useTrackUpdater(track.id);
  const t = useT();
  const busses = tracks.filter((b) => b.kind === 'bus' && b.id !== track.id && !wouldLoop({ tracks: tracks.map((x) => (x.id === track.id ? { ...x, output: undefined } : x)) }, track.id, b.id));
  if (!busses.length && !track.output) return null;
  return (
    <select className="strip-out" value={track.output ?? ''} title={t('bus.output')} onChange={(e) => update((tr) => void (e.target.value ? (tr.output = e.target.value) : delete tr.output), true)} onPointerDown={(e) => e.stopPropagation()}>
      <option value="">{t('bus.master')}</option>
      {busses.map((b) => (
        <option key={b.id} value={b.id}>
          → {b.name}
        </option>
      ))}
    </select>
  );
}

/** Sends to the returns (issue #17): one small knob per return bus. */
function Sends({ track }: { track: Track }) {
  const tracks = useStore((s) => s.project.tracks);
  const update = useTrackUpdater(track.id);
  const checkpoint = useStore((s) => s.checkpoint);
  const returns = tracks.filter((b) => b.kind === 'bus' && b.id !== track.id && (b.busFx || track.sends?.some((x) => x.to === b.id)) && !wouldLoop({ tracks: tracks.map((x) => (x.id === track.id ? { ...x, sends: [] } : x)) }, track.id, b.id));
  if (!returns.length) return null;
  return (
    <div className="strip-sends">
      {returns.map((b) => (
        <Knob
          key={b.id}
          label={b.name.slice(0, 6)}
          size={22}
          value={track.sends?.find((x) => x.to === b.id)?.level ?? 0}
          color={b.color}
          defaultValue={0}
          onStart={checkpoint}
          onChange={(v) =>
            update((tr) => {
              const rest = (tr.sends ?? []).filter((x) => x.to !== b.id);
              const old = tr.sends?.find((x) => x.to === b.id);
              tr.sends = v > 0 ? [...rest, { ...old, to: b.id, level: v }] : rest;
              if (!tr.sends.length) delete tr.sends;
            })
          }
          format={(v) => `${Math.round(v * 100)}%`}
        />
      ))}
    </div>
  );
}

/** A new bus (a group) or a return with the studio reverb or echo on it. */
export function addBus(kind: 'group' | 'reverb' | 'delay') {
  const s = useStore.getState();
  const name = kind === 'group' ? 'Bus' : kind === 'reverb' ? 'Reverb' : 'Echo';
  const n = s.project.tracks.filter((x) => x.kind === 'bus' && x.name.startsWith(name)).length;
  const track = makeTrack(s.project, 'bus', undefined, n ? `${name} ${n + 1}` : name);
  if (kind !== 'group') Object.assign(track, { busFx: kind, color: kind === 'reverb' ? '#a78bfa' : '#22d3ee' });
  s.commit((d) => void d.tracks.push(track));
  s.set({ selectedTrackId: track.id });
  return track;
}

function Strip({ track }: { track: Track }) {
  const update = useTrackUpdater(track.id);
  const checkpoint = useStore((s) => s.checkpoint);
  const selected = useStore((s) => s.selectedTrackId === track.id);
  const soloBy = useStore((s) => implied(s.project).solo.has(track.id));
  const muteBy = useStore((s) => implied(s.project).mute.has(track.id));
  const set = useStore((s) => s.set);
  const t = useT();
  // Issue #30: the track selected in the arrangement is the strip selected here, scrolled into view.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) revealIn(ref.current, ref.current?.closest<HTMLElement>('.mixer-strips'), 'x');
  }, [selected]);
  return (
    <div ref={ref} aria-selected={selected} className={`strip ${selected ? 'selected' : ''} ${track.kind === 'bus' ? 'bus' : ''}`} style={{ '--track': track.color } as CSSProperties} onPointerDown={() => set({ selectedTrackId: track.id })}>
      {/* Issue #33: what is above the fader gives way (and scrolls) when the dock is short. */}
      <div className="strip-top">
        <div className="strip-knobs">
          <Knob label={t('sc.pan')} size={26} value={track.pan} min={-1} max={1} bipolar defaultValue={0} onStart={checkpoint} onChange={(v) => update((t) => void (t.pan = v))} format={() => ''} />
          {!track.busFx && (
            <>
              <Knob label={t('mix.rev')} size={26} value={track.reverb} color="#a78bfa" defaultValue={track.kind === 'audio' ? 0 : 0.2} onStart={checkpoint} onChange={(v) => update((t) => void (t.reverb = v))} format={() => ''} />
          <Knob label={t('sc.echo')} size={26} value={track.delay} color="#22d3ee" defaultValue={0} onStart={checkpoint} onChange={(v) => update((t) => void (t.delay = v))} format={() => ''} />
            </>
          )}
        </div>
        <div className="strip-tools">
          <button
            className={`strip-fx ${track.fx && (track.fx.amp.on || track.fx.eq.on || track.fx.comp.on) ? 'on' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              set({ selectedTrackId: track.id, bottom: 'fx' });
            }}
            title={t('fx.open')}
          >
            FX
          </button>
          {track.kind === 'bus' ? (
            <select className="strip-role" value={track.busFx ?? ''} title={t('bus.fx')} onChange={(e) => update((tr) => void (e.target.value ? (tr.busFx = e.target.value as 'reverb' | 'delay') : delete tr.busFx), true)} onPointerDown={(e) => e.stopPropagation()}>
              <option value="">{t('bus.group')}</option>
              <option value="reverb">{t('bus.reverb')}</option>
              <option value="delay">{t('bus.delay')}</option>
            </select>
          ) : (
            <RoleSelect track={track} className="strip-role" compact />
          )}
        </div>
        <Sends track={track} />
        <OutputSelect track={track} />
      </div>
      <div className="strip-db">{faderDb(track.volume)}</div>
      <div className="strip-fader">
        <Meter id={track.id} />
        <input
          className="vfader"
          type="range"
          min={0}
          max={1}
          step={0.0025}
          value={volumeToFader(track.volume)}
          title={t('mix.faderHint')}
          onPointerDown={checkpoint}
          onDoubleClick={() => update((t) => void (t.volume = 0.8), true)}
          onChange={(e) => update((t) => void (t.volume = faderToVolume(Number(e.target.value))))}
        />
      </div>
      <div className="strip-btns">
        <button className={`ms mute ${track.mute ? 'on' : muteBy ? 'implied' : ''}`} title={muteBy ? t('mix.impliedMute') : undefined} onClick={() => update((t) => void (t.mute = !t.mute), true)}>M</button>
        <button className={`ms solo ${track.solo ? 'on' : soloBy ? 'implied' : ''}`} title={soloBy ? t('mix.impliedSolo') : undefined} onClick={() => update((t) => void (t.solo = !t.solo), true)}>S</button>
        <button className={`ms polarity ${track.polarity ? 'on' : ''}`} title={t('mon.polarity')} onClick={() => update((tr) => void (tr.polarity ? delete tr.polarity : (tr.polarity = true)), true)}>
          Ø
        </button>
      </div>
      <div className="strip-name" title={track.name}>
        {track.name}
      </div>
    </div>
  );
}

export function Mixer() {
  const tracks = useStore((s) => s.project.tracks);
  const master = useStore((s) => s.project.masterVolume);
  const commit = useStore((s) => s.commit);
  const checkpoint = useStore((s) => s.checkpoint);
  const t = useT();
  return (
    <div className="mixer">
      <div className="mixer-strips">
        {tracks.map((t) => (
          <Strip key={t.id} track={t} />
        ))}
        <div className="mixer-add">
          <button className="mini" onClick={() => addBus('group')} title={t('bus.addGroupHint')}>
            + {t('bus.addGroup')}
          </button>
          <button className="mini" onClick={() => addBus('reverb')} title={t('bus.addReturnHint')}>
            + {t('bus.addReverb')}
          </button>
          <button className="mini" onClick={() => addBus('delay')} title={t('bus.addReturnHint')}>
            + {t('bus.addDelay')}
          </button>
        </div>
      </div>
      <ReferenceStrip />
      <LoudnessPanel />
      <MasterChainPanel />
      <div className="strip master">
        <div className="strip-knobs master-title">
          {t('mix.master')}
          <button
            className="mini mixer-analyze"
            onClick={() => {
              useStore.getState().set({ bottom: 'analysis' });
              void runAnalysis();
            }}
            title={t('an.mixerHint')}
          >
            {t('an.run')}
          </button>
        </div>
        <div className="strip-db">{faderDb(master)}</div>
        <div className="strip-fader">
          <Meter id="master" />
          <input
            className="vfader"
            type="range"
            min={0}
            max={1}
            step={0.0025}
            value={volumeToFader(master)}
            onPointerDown={checkpoint}
            onDoubleClick={() => commit((d) => void (d.masterVolume = 0.8))}
            onChange={(e) => commit((d) => void (d.masterVolume = faderToVolume(Number(e.target.value))), { history: false })}
          />
        </div>
        <div className="strip-name">{t('mix.out')}</div>
      </div>
    </div>
  );
}

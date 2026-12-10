import { openAudioSettings } from './AudioSettings';
import { THEMES, setTheme, useTheme } from '../ui/theme';
import { openAbout, useAbout } from './About';
import { openWavExport } from './WavExport';
import { useRef, useState } from 'react';
import { VoiceButton } from './Voice';
import { useConfig } from '../config';
import { useDiagnostics } from './Diagnostics';
import { installApp, isSafari, usePwa } from '../pwa';
import { useOverlays } from './Welcome';
import { beginTour } from '../firstRun';
import { ShareButton } from './Collab';
import { useStore } from '../store';
import { engine } from '../audio/engine';
import { BEATS_PER_BAR, KEYS, clamp, faderToVolume, keyInterval, volumeToFader } from '../music';
import { usePosition } from '../hooks';
import { startRecording, stopRecording } from '../input';
import { commands } from '../commands';
import { loadDemo } from '../demo';
import * as I from './Icons';
import { importAudioFlow, importSoundFontFlow, openProjectFile, pickFiles } from './ImportUI';
import { saveProject } from '../importers';
import { useLint } from '../lintLive';
import { LANGS, setLang, useLang, useT } from '../i18n';
import { MicButton } from './Mic';
import { recordFromMic, stopMicRecording, useMic, useRecSetup } from '../recording';
import { useEnsemble } from '../ensemble/engines';

export async function togglePlay() {
  const s = useStore.getState();
  if (s.isRecording) stopRecording();
  if (engine.playing) {
    engine.stop();
    s.set({ isPlaying: false });
  } else {
    await engine.play();
    s.set({ isPlaying: true });
  }
}

/**
 * Record: MIDI on an instrument or drum track; audio from the input when the selected track is an audio
 * track or audio tracks are armed (issue #11). Pressed again, it stops.
 */
export async function toggleRecord() {
  const s = useStore.getState();
  if (s.isRecording) return stopRecording();
  const mic = useMic.getState().state;
  if (mic !== 'idle') return void (mic === 'recording' || mic === 'countin' ? stopMicRecording() : undefined);
  const selected = s.project.tracks.find((t) => t.id === s.selectedTrackId);
  const armed = Object.keys(useRecSetup.getState().armed).some((id) => s.project.tracks.some((t) => t.id === id && t.kind === 'audio'));
  if (selected?.kind === 'audio' || armed) {
    try {
      await recordFromMic({ mode: 'audio', trackId: selected?.kind === 'audio' ? selected.id : undefined });
    } catch (e) {
      s.notify((e as Error).message);
    }
    return;
  }
  await startRecording();
}

export function rewind() {
  engine.position = useStore.getState().project.loop.enabled ? useStore.getState().project.loop.start : 0;
}

function Lcd() {
  const pos = usePosition();
  const project = useStore((s) => s.project);
  const commit = useStore((s) => s.commit);
  const [editingTempo, setEditingTempo] = useState(false);
  const [offer, setOffer] = useState<{ shift: number; clips: number } | null>(null);
  const drag = useRef<{ y: number; bpm: number } | null>(null);
  const t = useT();

  const bar = Math.floor(pos / BEATS_PER_BAR) + 1;
  const beat = Math.floor(pos % BEATS_PER_BAR) + 1;
  const tick = Math.floor((pos % 1) * 4) + 1;

  return (
    <div className="lcd">
      <div className="lcd-cell lcd-pos">
        <div className="lcd-value">
          {String(bar).padStart(3, '0')}
          <span className="lcd-dim">.</span>
          {beat}
          <span className="lcd-dim">.</span>
          {tick}
        </div>
        <div className="lcd-label">{t('lcd.position')}</div>
      </div>
      <div
        className="lcd-cell lcd-tempo"
        title={t('lcd.tempoHint')}
        onPointerDown={(e) => {
          if (editingTempo) return;
          (e.target as Element).setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, bpm: project.bpm };
          useStore.getState().checkpoint();
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const bpm = clamp(Math.round(drag.current.bpm + (drag.current.y - e.clientY) / 3), 40, 240);
          if (bpm !== project.bpm) commit((d) => void (d.bpm = bpm), { history: false });
        }}
        onPointerUp={() => (drag.current = null)}
        onDoubleClick={() => setEditingTempo(true)}
      >
        {editingTempo ? (
          <input
            autoFocus
            className="lcd-input"
            defaultValue={project.bpm}
            onBlur={(e) => {
              const v = clamp(Number(e.target.value) || project.bpm, 40, 240);
              commit((d) => void (d.bpm = v));
              setEditingTempo(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <div className="lcd-value">{Math.round(project.bpm)}</div>
        )}
        <div className="lcd-label">{t('lcd.tempo')}</div>
      </div>
      <div className="lcd-cell lcd-key">
        <select
          className="lcd-select"
          value={project.key}
          onChange={(e) => {
            const from = project.key;
            commit((d) => void (d.key = e.target.value));
            // Audio clips don't follow a key change by themselves: offer it.
            const shift = keyInterval(from, e.target.value);
            const clips = project.regions.filter((r) => r.audio).length;
            if (shift && clips) setOffer({ shift, clips });
          }}
        >
          {KEYS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <div className="lcd-label">{t('lcd.key')}</div>
        {offer && (
          <div className="key-offer">
            <button
              className="mini"
              onClick={() => {
                commit(
                  (d) => {
                    for (const r of d.regions)
                      if (r.audio) {
                        const v = +((r.audio.pitch ?? 0) + offer.shift).toFixed(2);
                        if (v) r.audio.pitch = v;
                        else delete r.audio.pitch;
                      }
                  },
                  { label: t('audio.transposeLabel') },
                );
                setOffer(null);
              }}
            >
              {t('audio.transposeClips', { n: offer.clips, s: (offer.shift > 0 ? '+' : '') + offer.shift })}
            </button>
            <button className="icon-btn" onClick={() => setOffer(null)}>
              <I.Close width={12} height={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ProjectMenu() {
  const [open, setOpen] = useState(false);
  const pwa = usePwa();
  const fileRef = useRef<HTMLInputElement>(null);
  const s = useStore();
  const t = useT();
  const lang = useLang((l) => l.lang);
  const close = () => setOpen(false);
  const theme = useTheme((x) => x.pref);
  const available = useAbout((a) => a.available);


  return (
    <div className="menu-wrap">
      <button className="icon-btn" onClick={() => setOpen(!open)} title={t('menu.title')}>
        <I.Menu />
      </button>
      {open && (
        <>
          <div className="menu-scrim" onClick={close} />
          <div className="menu">
            <button onClick={() => (close(), commands.new_project({}))}>{t('menu.new')}</button>
            <button onClick={() => (close(), loadDemo())}>{t('menu.demo')}</button>
            <button onClick={() => (close(), useOverlays.setState({ templates: true }))}>{t('wel.examples')}</button>
            <hr />
            <button onClick={() => (close(), void saveProject())}>{t('menu.save')}</button>
            <button onClick={() => (close(), fileRef.current?.click())}>{t('menu.open')}</button>
            <hr />
            <button onClick={() => (close(), void importAudioFlow())}>{t('menu.importAudio')}</button>
            <button onClick={() => (close(), void importSoundFontFlow())}>{t('menu.importSf')}</button>
            <button
              onClick={async () => {
                close();
                const [f] = await pickFiles('.mid,.midi,audio/midi');
                if (!f) return;
                try {
                  await commands.import_midi_file({ file: f });
                } catch (e) {
                  s.notify((e as Error).message);
                }
              }}
            >
              {t('menu.importMidi')}
            </button>
            <hr />
            <button onClick={() => (close(), openWavExport())}>{t('menu.exportWav')}</button>
            <button onClick={() => (close(), commands.export_midi({}))}>{t('menu.exportMidi')}</button>
            <button onClick={() => (close(), openAudioSettings())}>{t('au.menu')}</button>
            <div className="menu-theme" role="group" aria-label={t('theme.label')}>
              <span>{t('theme.label')}</span>
              {THEMES.map((th) => (
                <button key={th} className={`mini ${theme === th ? 'on' : ''}`} onClick={() => setTheme(th)}>
                  {t(`theme.${th}` as never)}
                </button>
              ))}
            </div>
            <button onClick={() => (close(), openAbout())}>
              {t('about.menu')}
              {available && <span className="ab-dot" aria-label={t('about.available', { v: available })} />}
            </button>
            <button
              onClick={async () => {
                close();
                const [f] = await pickFiles('.dawproject');
                if (!f) return;
                try {
                  await commands.import_dawproject_file({ file: f });
                } catch (e) {
                  s.notify((e as Error).message);
                }
              }}
            >
              {t('menu.importDaw')}
            </button>
            <button onClick={() => (close(), void Promise.resolve(commands.export_dawproject({})).catch((e: Error) => s.notify(e.message)))}>{t('menu.exportDaw')}</button>
            <button onClick={() => (close(), useOverlays.setState({ exportPlatforms: true }))}>{t('ex.menu')}</button>
            <hr />
            <button onClick={() => (close(), useOverlays.setState({ shortcuts: true }))}>{t('sc.title')} (?)</button>
            {!pwa.installed && (pwa.canInstall || isSafari()) && (
              <button onClick={() => (close(), pwa.canInstall ? void installApp() : s.notify(t('pwa.safari')))}>{t('pwa.install')}</button>
            )}
            <button onClick={() => (close(), beginTour(true))}>{t('tour.replay')}</button>
            <button onClick={() => (close(), useDiagnostics.setState({ open: true }))}>{t('diag.title')}</button>
            <hr />
            <div className="menu-label">{t('menu.language')}</div>
            <div className="lang-switch">
              {LANGS.map((l) => (
                <button key={l.id} className={l.id === lang ? 'on' : ''} onClick={() => setLang(l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".json,.openband,application/json,application/zip"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          await openProjectFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function ProblemsBadge() {
  const counts = useLint((l) => l.counts);
  const open = useStore((s) => s.bottom === 'problems');
  const set = useStore((s) => s.set);
  const t = useT();
  const n = counts.error + counts.warn;
  return (
    <button className={`icon-btn pb-badge ${open ? 'on' : ''} ${counts.error ? 'error' : n ? 'warn' : ''}`} onClick={() => set({ bottom: open ? null : 'problems' })} title={t('lint.badge', { e: counts.error, w: counts.warn, i: counts.info })}>
      <I.Sparkles />
      {n > 0 && <span className="pb-count">{n}</span>}
    </button>
  );
}

export function Toolbar() {
  const s = useStore();
  const collabOn = useConfig((c) => c.features.collab);
  const p = s.project;
  const micBusy = useMic((m) => m.state === 'recording' || m.state === 'countin');
  const t = useT();
  const toggleBottom = (b: typeof s.bottom) => s.set({ bottom: s.bottom === b ? null : b });

  return (
    <header className="toolbar">
      <div className="tb-group tb-left">
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 64 64">
            <defs>
              <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff7a59" />
                <stop offset=".5" stopColor="#b14cff" />
                <stop offset="1" stopColor="#3cc8ff" />
              </linearGradient>
            </defs>
            <path d="M8 40c7 0 7-16 14-16s7 16 14 16 7-16 14-16" fill="none" stroke="url(#bg)" strokeWidth="7" strokeLinecap="round" />
          </svg>
          <input className="project-name" value={p.name} onChange={(e) => s.commit((d) => void (d.name = e.target.value), { history: false })} />
        </div>
        <button className={`icon-btn ${s.libraryOpen ? 'on' : ''}`} onClick={() => s.set({ libraryOpen: !s.libraryOpen })} title={t('tb.library')}>
          <I.Library />
        </button>
        <button className={`icon-btn ${s.bottom === 'smart' ? 'on' : ''}`} onClick={() => toggleBottom('smart')} title="Smart Controls (B)">
          <I.Sliders />
        </button>
        <button className={`icon-btn ${s.bottom === 'editor' ? 'on' : ''}`} onClick={() => toggleBottom('editor')} title="Editor (E)">
          <I.PianoRoll />
        </button>
        <button className={`icon-btn ${s.bottom === 'mixer' ? 'on' : ''}`} onClick={() => toggleBottom('mixer')} title="Mixer (X)">
          <I.Mixer />
        </button>
      </div>

      <div className="tb-group tb-center">
        <div className="transport">
          <button className="t-btn" onClick={rewind} title={t('tb.toStart')}>
            <I.ToStart />
          </button>
          <button className={`t-btn t-play ${s.isPlaying ? 'on' : ''}`} onClick={togglePlay} title={t('tb.play')}>
            {s.isPlaying ? <I.Pause /> : <I.Play />}
          </button>
          <button className={`t-btn t-rec ${s.isRecording || micBusy ? 'on' : ''}`} onClick={toggleRecord} title={t('tb.record')}>
            <I.Record />
          </button>
          <MicButton />
          <button
            className={`t-btn t-cycle ${p.loop.enabled ? 'on' : ''}`}
            onClick={() => s.commit((d) => void (d.loop.enabled = !d.loop.enabled))}
            title={t('tb.cycle')}
          >
            <I.Cycle />
          </button>
        </div>
        <Lcd />
        <button
          className={`t-btn t-metro ${p.metronome ? 'on' : ''}`}
          onClick={() => s.commit((d) => void (d.metronome = !d.metronome), { history: false })}
          title={t('tb.metronome')}
        >
          <I.Metronome />
        </button>
      </div>

      <div className="tb-group tb-right">
        <button
          className="icon-btn"
          onClick={() => s.undo()}
          disabled={!s.past.length && !s.activeTransaction}
          title={s.past.length ? t('tb.undoLabel', { label: s.past[s.past.length - 1].label, n: s.past[s.past.length - 1].commands }) : t('tb.undo')}
        >
          <I.Undo />
        </button>
        <button
          className="icon-btn"
          onClick={() => s.redo()}
          disabled={!s.future.length}
          title={s.future.length ? t('tb.redoLabel', { label: s.future[0].label, n: s.future[0].commands }) : t('tb.redo')}
        >
          <I.Redo />
        </button>
        <div className="master-vol" title={t('tb.masterVolume')}>
          <I.Speaker width={16} height={16} />
          <input
            type="range"
            min={0}
            max={1}
            step={0.0025}
            value={volumeToFader(p.masterVolume)}
            onChange={(e) => s.commit((d) => void (d.masterVolume = faderToVolume(Number(e.target.value))), { history: false })}
          />
        </div>
        <VoiceButton />
        <button className={`icon-btn ${s.keyboardOpen ? 'on' : ''}`} onClick={() => s.set({ keyboardOpen: !s.keyboardOpen })} title={t('tb.typing')}>
          <I.Keyboard />
        </button>
        <ProblemsBadge />
        {collabOn && <ShareButton />}
        <button className="icon-btn create-btn" onClick={() => useEnsemble.setState({ createOpen: true })} title={t('en.createTip')}>
          <span aria-hidden>✦</span> <span className="create-label">{t('en.createShort')}</span>
        </button>
        <button className={`ai-pill ${s.bridgeStatus}`} onClick={() => s.set({ aiOpen: !s.aiOpen })} title={t('tb.ai')}>
          <span className="dot" />
          <I.Sparkles width={15} height={15} />
          <span>{s.bridgeStatus === 'connected' ? t('tb.aiConnected') : 'MCP'}</span>
        </button>
        <ProjectMenu />
      </div>
    </header>
  );
}

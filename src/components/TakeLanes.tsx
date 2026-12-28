// Take lanes and the comp tool (issue #35, as on Cubase): under an audio track, one lane per take of its
// clips. With the comp tool: click a take inside a segment of the comp to hear that take there; drag across a
// lane to give that stretch to the take; Alt-click cuts the comp; drag a cut to move it on every lane (#50).
// With the arrow (#46): drag a take to move it in time; once the lanes are sliced, a drag moves only the slice
// under the pointer (#63). Each slice the comp plays has its own clip gain (#61; the whole take's when the lane
// isn't sliced), and on the track the comp shows one clip per slice, each with its own gain and place.
import { useState, type CSSProperties } from 'react';
import type { Region, Take, Track } from '../types';
import { useStore } from '../store';
import { runCommand } from '../commands';
import { compCuts, cutSegment, moveCut, paintSegment, pickSegment, segmentAt, type CompSegment } from '../takes';
import { useSnap } from '../ui/regionEdit';
import { hoverLanes, pickLaneTool, useLaneTool, type LaneTool } from '../laneTool';
import { useAltKey } from '../hooks';
import { Waveform } from './Audio';
import { LiveTakeView } from './LiveTake';
import { useLiveTakes } from '../recording';
import { GainHandle } from './ClipGain';
import { useT } from '../i18n';
import * as I from './Icons';

export const LANE_H = 46;
/** How near (px) a cut must be to grab it. */
const CUT_GRAB = 5;

/** The takes a clip's lanes show: all but its comp. */
export const laneTakes = (r: Region): Take[] => (r.takes ?? []).filter((t) => t.id !== r.comp?.takeId && t.audio);

/** Whether the clip plays its comp now. */
export const playsComp = (r: Region) => !!r.comp && r.activeTakeId === r.comp.takeId;

/** What plays where now: the comp's segments while the comp is active, else the active take everywhere. */
export function currentSegments(r: Region): CompSegment[] {
  if (playsComp(r)) return r.comp!.segments.map((s) => ({ ...s }));
  const active = laneTakes(r).find((t) => t.id === r.activeTakeId) ?? laneTakes(r).at(-1);
  return active ? [{ from_beat: 0, to_beat: r.length, take_id: active.id }] : [];
}

const notify = (e: unknown) => useStore.getState().notify((e as Error).message);
const apply = (r: Region, segments: CompSegment[]) => {
  // One whole take: just that take, no comp to build.
  if (segments.length === 1 && segments[0].from_beat <= 1e-6 && segments[0].to_beat >= r.length - 1e-6 && !playsComp(r)) return runCommand('set_active_take', { region_id: r.id, take_id: segments[0].take_id }, 'ui').catch(notify);
  return runCommand('comp_takes', { region_id: r.id, segments }, 'ui').catch(notify);
};
/**
 * A take's clip changed by hand: its gain, or moved by `shift` beats. With `at_beat`, only the slice of its
 * lane there (issues #61, #63): that slice's gain, or that slice moved alone.
 */
export const setTakeClip = (r: Region, take: Take, change: { gain?: number; shift_beats?: number; at_beat?: number }) => runCommand('set_take_clip', { region_id: r.id, take_id: take.id, ...change }, 'ui').catch(notify);
/** Whether the lanes of a clip are sliced (the comp has cuts): then a drag moves one slice, not the take. */
const sliced = (r: Region) => currentSegments(r).length > 1;
/** A point safely inside a slice, to name it (its start can sit on a cut). */
const inside = (s: CompSegment) => s.from_beat + Math.min(1e-3, (s.to_beat - s.from_beat) / 2);
/** Split a clip at a beat on the song (Alt-click with the arrow, #49). */
export const splitClipAt = (r: Region, beat: number) => {
  if (beat <= r.start + 1e-6 || beat >= r.start + r.length - 1e-6) return;
  return runCommand('split_region', { region_id: r.id, at_beat: beat }, 'ui').catch(notify);
};
/** The snap on the lanes: a 16th or a beat with snap on, by zoom; a 64th with it off. */
export const useLaneSnap = () => {
  const zoom = useStore((s) => s.zoom);
  const on = useSnap((s) => s.on);
  return on ? (zoom >= 22 ? 0.25 : 1) : 1 / 64;
};

/** The lanes button on an audio track's header. */
export function LanesButton({ track }: { track: Track }) {
  const t = useT();
  const open = useStore((s) => !!s.takeLanes[track.id]);
  const n = useStore((s) => Math.max(0, ...s.project.regions.filter((r) => r.trackId === track.id && r.audio).map((r) => laneTakes(r).length)));
  return (
    <button
      className={`ms lanes ${open ? 'on' : ''} ${n > 1 ? 'has' : ''}`}
      onClick={() => useStore.getState().set({ takeLanes: { ...useStore.getState().takeLanes, [track.id]: !open } })}
      title={n > 1 ? t('lanes.toggleN', { n }) : t('lanes.toggle')}
      aria-pressed={open}
    >
      L
    </button>
  );
}

/** Issue #46: the arrow and the comp tool, in the toolbar while some lanes are open. */
export function LaneToolButtons() {
  const t = useT();
  const any = useStore((s) => Object.values(s.takeLanes).some(Boolean));
  const tool = useLaneTool((s) => s.tool);
  if (!any) return null;
  return (
    <div className="lane-tools" role="radiogroup" aria-label={t('lanes.tools')}>
      <button className={`icon-btn lane-tool-select ${tool === 'select' ? 'on' : ''}`} role="radio" aria-checked={tool === 'select'} onClick={() => pickLaneTool('select')} title={t('lanes.toolSelect')}>
        <I.ArrowTool />
      </button>
      <button className={`icon-btn lane-tool-comp ${tool === 'comp' ? 'on' : ''}`} role="radio" aria-checked={tool === 'comp'} onClick={() => pickLaneTool('comp')} title={t('lanes.toolComp')}>
        <I.CompTool />
      </button>
    </div>
  );
}

type Drag =
  | { kind: 'paint'; regionId: string; lane: number; from: number; to: number }
  | { kind: 'cut'; regionId: string; at: number; to: number }
  | { kind: 'shift'; regionId: string; lane: number; by: number }
  /** Issue #63: one slice of a lane moved alone. */
  | { kind: 'piece'; regionId: string; lane: number; from: number; to: number; by: number };

export function TakeLanes({ track }: { track: Track }) {
  const t = useT();
  const open = useStore((s) => !!s.takeLanes[track.id]);
  const regions = useStore((s) => s.project.regions);
  const zoom = useStore((s) => s.zoom);
  const bpm = useStore((s) => s.project.bpm);
  const tool = useLaneTool((s) => s.tool);
  const alt = useAltKey();
  const snap = useLaneSnap();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<{ regionId: string; lane: number; x: number; nearCut: number | null } | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  // Issue #53: while this track records, the new take grows on a lane of its own below the others.
  const recording = useLiveTakes((s) => s.takes.some((x) => x.trackId === track.id));
  if (!open || track.kind !== 'audio') return null;
  const clips = regions.filter((r) => r.trackId === track.id && r.audio && laneTakes(r).length);
  const taken = Math.max(0, ...clips.map((r) => laneTakes(r).length));
  const lanes = taken + (recording ? 1 : 0);
  const close = () => useStore.getState().set({ takeLanes: { ...useStore.getState().takeLanes, [track.id]: false } });
  const style = { height: Math.max(1, lanes) * LANE_H, '--track': track.color } as CSSProperties;
  const clamp = (r: Region, b: number) => Math.max(0, Math.min(r.length, b));
  const snapped = (r: Region, b: number) => clamp(r, Math.round(b / snap) * snap);
  /** The cut of the comp near `beat` (within a few pixels), if any. */
  const cutNear = (r: Region, beat: number) => compCuts(currentSegments(r)).find((c) => Math.abs(c - beat) * zoom <= CUT_GRAB) ?? null;

  const down = (e: React.PointerEvent<HTMLDivElement>, r: Region, lane: number, take: Take) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setMenu(null);
    const box = e.currentTarget.getBoundingClientRect();
    const beatOf = (x: number) => (x - box.left) / zoom;
    const x0 = e.clientX;
    const from = snapped(r, beatOf(e.clientX));
    const grabbed = tool === 'comp' && !e.altKey ? cutNear(r, beatOf(e.clientX)) : null;
    const at0 = clamp(r, beatOf(e.clientX));
    // Issue #63: on sliced lanes the arrow moves the slice under the pointer, not the whole take.
    const slice = tool === 'select' && sliced(r) ? currentSegments(r)[segmentAt(currentSegments(r), at0)] : undefined;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - x0) < 4) return;
      moved = true;
      const by = Math.round((ev.clientX - x0) / zoom / snap) * snap;
      if (grabbed !== null) setDrag({ kind: 'cut', regionId: r.id, at: grabbed, to: snapped(r, beatOf(ev.clientX)) });
      else if (slice) setDrag({ kind: 'piece', regionId: r.id, lane, from: slice.from_beat, to: slice.to_beat, by });
      else if (tool === 'select') setDrag({ kind: 'shift', regionId: r.id, lane, by });
      else setDrag({ kind: 'paint', regionId: r.id, lane, from, to: snapped(r, beatOf(ev.clientX)) });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDrag(null);
      const segs = currentSegments(r);
      const at = snapped(r, beatOf(ev.clientX));
      if (e.altKey && !moved) {
        // #49: the comp tool cuts every lane; the arrow only where the take pointed at is playing.
        if (tool === 'select' && !segs.some((s) => s.take_id === take.id && at > s.from_beat && at < s.to_beat)) return;
        return void apply(r, cutSegment(segs, at));
      }
      if (grabbed !== null) {
        if (moved && Math.abs(at - grabbed) > 1e-6) void apply(r, moveCut(segs, grabbed, at));
        return;
      }
      if (tool === 'select') {
        const by = Math.round((ev.clientX - x0) / zoom / snap) * snap;
        if (moved && by) void setTakeClip(r, take, slice ? { shift_beats: by, at_beat: inside(slice) } : { shift_beats: by });
        return;
      }
      void apply(r, moved && at !== from ? paintSegment(segs, from, at, take.id) : pickSegment(segs, clamp(r, beatOf(ev.clientX)), take.id));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const hovering = (e: React.PointerEvent<HTMLDivElement>, r: Region, lane: number) => {
    const box = e.currentTarget.getBoundingClientRect();
    const beat = (e.clientX - box.left) / zoom;
    setHover({ regionId: r.id, lane, x: e.clientX - box.left, nearCut: tool === 'comp' ? cutNear(r, beat) : null });
  };

  return (
    <div className="lanes-row" style={style}>
      <div className="lanes-head">
        {Array.from({ length: Math.max(1, lanes) }, (_, k) => (
          <div key={k} className="lanes-name" style={{ height: LANE_H }}>
            {k === 0 && (
              <button className="icon-btn lanes-close" onClick={close} title={t('lanes.close')}>
                <I.Close width={12} height={12} />
              </button>
            )}
            <span className={recording && k === taken ? 'lanes-rec' : ''}>{recording && k === taken ? t('lanes.recordingLane', { n: k + 1 }) : lanes ? t('lanes.lane', { n: k + 1 }) : t('lanes.none')}</span>
          </div>
        ))}
      </div>
      <div
        className={`lanes-body tool-${tool} ${alt ? 'slicing' : ''}`}
        title={t(tool === 'comp' ? 'lanes.hint' : 'lanes.hintSelect')}
        onPointerEnter={() => hoverLanes(true)}
        onPointerLeave={() => (hoverLanes(false), setHover(null))}
        onContextMenu={(e) => {
          e.preventDefault();
          const box = e.currentTarget.getBoundingClientRect();
          setMenu({ x: e.clientX - box.left, y: e.clientY - box.top });
        }}
      >
        {clips.flatMap((r) => {
          const segs = drag?.kind === 'cut' && drag.regionId === r.id ? moveCut(currentSegments(r), drag.at, drag.to) : currentSegments(r);
          const takes = laneTakes(r);
          // #49: where the scissors would cut, snapped, on every lane (comp) or the one pointed at (arrow).
          const slice = alt && hover?.regionId === r.id ? snapped(r, hover.x / zoom) : null;
          return takes.map((take, k) => {
            const used = segs.filter((s) => s.take_id === take.id);
            const seconds = (r.length * 60) / bpm;
            const paint = drag?.kind === 'paint' && drag.regionId === r.id && drag.lane === k ? drag : null;
            const shift = drag?.kind === 'shift' && drag.regionId === r.id && drag.lane === k ? drag.by : 0;
            const showSlice = slice !== null && (tool === 'comp' || hover?.lane === k);
            const grab = !alt && hover?.regionId === r.id && hover.nearCut !== null;
            return (
              <div
                key={`${r.id}:${take.id}`}
                className={`lane-take ${used.length ? 'used' : ''} ${grab ? 'at-cut' : ''} ${shift ? 'shifting' : ''}`}
                style={{ left: r.start * zoom, width: Math.max(6, r.length * zoom - 1), top: k * LANE_H, height: LANE_H - 4 }}
                onPointerDown={(e) => down(e, r, k, take)}
                onPointerMove={(e) => hovering(e, r, k)}
                data-take={take.name}
              >
                <div className="lane-content" style={shift ? { transform: `translateX(${shift * zoom}px)` } : undefined}>
                  <Waveform sampleId={take.audio!.sampleId} offset={take.audio!.offset} seconds={seconds} gain={take.audio!.gain} className="lane-wave" />
                </div>
                <span className="lane-take-name">{take.name}</span>
                {/* Issue #61: one clip gain per slice the take plays; the whole take's when it plays none. */}
                {!used.length && <GainHandle gain={take.audio!.gain} className="lane-gain" onEnd={(g) => void setTakeClip(r, take, { gain: g })} />}
                {used.map((s, i) => {
                  const piece = drag?.kind === 'piece' && drag.regionId === r.id && drag.lane === k && Math.abs(drag.from - s.from_beat) < 1e-6 ? drag.by : 0;
                  const g = take.audio!.gain * (s.gain ?? 1);
                  return (
                    <div key={i} className={`lane-use ${s.shift ? 'moved' : ''} ${piece ? 'shifting' : ''}`} style={{ left: (s.from_beat + piece) * zoom, width: (s.to_beat - s.from_beat) * zoom }} data-slice={i}>
                      {(s.shift || s.gain !== undefined || piece) && (
                        <Waveform sampleId={take.audio!.sampleId} offset={take.audio!.offset + ((s.from_beat - (s.shift ?? 0)) * 60) / bpm} seconds={((s.to_beat - s.from_beat) * 60) / bpm} gain={g} className="lane-wave piece-wave" />
                      )}
                      {sliced(r) && <GainHandle gain={g} className="lane-gain" onEnd={(v) => void setTakeClip(r, take, { gain: v, at_beat: inside(s) })} />}
                      {piece !== 0 && <span className="lane-shift">{`${piece > 0 ? '+' : '−'}${Math.abs(piece)} ${t('lanes.beats')}`}</span>}
                    </div>
                  );
                })}
                {!sliced(r) && used.length > 0 && <GainHandle gain={take.audio!.gain * (used[0].gain ?? 1)} className="lane-gain" onEnd={(g) => void setTakeClip(r, take, { gain: g })} />}
                {drag?.kind === 'piece' && drag.regionId === r.id && drag.lane === k && !used.some((s) => Math.abs(drag.from - s.from_beat) < 1e-6) && (
                  <div className="lane-use shifting" style={{ left: (drag.from + drag.by) * zoom, width: (drag.to - drag.from) * zoom }} />
                )}
                {segs.slice(1).map((s, i) => (
                  <div key={`c${i}`} className={`lane-cut ${drag?.kind === 'cut' && drag.regionId === r.id ? 'moving' : ''}`} style={{ left: s.from_beat * zoom }} />
                ))}
                {paint && <div className="lane-paint" style={{ left: Math.min(paint.from, paint.to) * zoom, width: Math.abs(paint.to - paint.from) * zoom }} />}
                {shift !== 0 && <span className="lane-shift">{`${shift > 0 ? '+' : '−'}${Math.abs(shift)} ${t('lanes.beats')}`}</span>}
                {showSlice && <div className="slice-line" style={{ left: slice! * zoom }} />}
              </div>
            );
          });
        })}
        {recording && <LiveTakeView trackId={track.id} zoom={zoom} lane={{ top: taken * LANE_H + 2, height: LANE_H - 4, label: t('lanes.recordingLane', { n: taken + 1 }) }} />}
        {menu && <LaneToolMenu at={menu} onClose={() => setMenu(null)} />}
      </div>
    </div>
  );
}

/** Issue #46: the tools on a right-click over the lanes, as Cubase has them. */
function LaneToolMenu({ at, onClose }: { at: { x: number; y: number }; onClose: () => void }) {
  const t = useT();
  const tool = useLaneTool((s) => s.tool);
  const pick = (x: LaneTool) => (pickLaneTool(x), onClose());
  return (
    <div className="lane-menu" style={{ left: at.x, top: at.y }} onPointerDown={(e) => e.stopPropagation()} onPointerLeave={onClose} role="menu">
      <button className={tool === 'select' ? 'on' : ''} onClick={() => pick('select')} role="menuitemradio" aria-checked={tool === 'select'}>
        <I.ArrowTool width={14} height={14} /> {t('lanes.toolSelect')}
      </button>
      <button className={tool === 'comp' ? 'on' : ''} onClick={() => pick('comp')} role="menuitemradio" aria-checked={tool === 'comp'}>
        <I.CompTool width={14} height={14} /> {t('lanes.toolComp')}
      </button>
    </div>
  );
}

/**
 * Issues #45, #46: a clip playing its comp shows, on the track, one clip per stretch of the comp, each from
 * its take: its own clip gain, and dragged it moves that take (on its lane too). The clip's header moves the
 * whole clip with all its takes. Alt-click splits the clip there (#49).
 */
export function CompPieces({ region }: { region: Region }) {
  const zoom = useStore((s) => s.zoom);
  const t = useT();
  const snap = useLaneSnap();
  const alt = useAltKey();
  const [shift, setShift] = useState<{ index: number; by: number } | null>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const takes = region.takes ?? [];
  const segs = region.comp!.segments;
  const down = (e: React.PointerEvent<HTMLDivElement>, index: number, take: Take) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    useStore.getState().selectRegion(region);
    const box = e.currentTarget.parentElement!.getBoundingClientRect();
    const x0 = e.clientX;
    let by = 0;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - x0) < 4) return;
      moved = true;
      by = Math.round((ev.clientX - x0) / zoom / snap) * snap;
      setShift({ index, by });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setShift(null);
      if (e.altKey && !moved) return void splitClipAt(region, region.start + Math.round((ev.clientX - box.left) / zoom / snap) * snap);
      // Issue #63: the piece moves alone, not every stretch of its take.
      if (moved && by) void setTakeClip(region, take, { shift_beats: by, at_beat: inside(segs[index]) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const slice = alt && hoverX !== null ? Math.round(hoverX / zoom / snap) * snap : null;
  return (
    <div className={`comp-pieces ${alt ? 'slicing' : ''}`} onPointerMove={(e) => setHoverX(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setHoverX(null)}>
      {segs.map((s, i) => {
        const take = takes.find((x) => x.id === s.take_id);
        if (!take?.audio) return null;
        const by = shift?.index === i ? shift.by : 0;
        return (
          <div
            key={`${i}:${s.take_id}`}
            className={`comp-piece ${by ? 'shifting' : ''}`}
            style={{ left: s.from_beat * zoom, width: Math.max(2, (s.to_beat - s.from_beat) * zoom) }}
            onPointerDown={(e) => down(e, i, take)}
            title={t('lanes.piece', { take: take.name })}
            data-take={take.name}
          >
            <span className="comp-piece-name">{take.name}</span>
            <GainHandle gain={take.audio.gain * (s.gain ?? 1)} className="piece-gain" onStart={() => useStore.getState().selectRegion(region)} onEnd={(g) => void setTakeClip(region, take, { gain: g, at_beat: inside(s) })} />
            {by !== 0 && <span className="lane-shift">{`${by > 0 ? '+' : '−'}${Math.abs(by)} ${t('lanes.beats')}`}</span>}
          </div>
        );
      })}
      {slice !== null && <div className="slice-line" style={{ left: slice * zoom }} />}
    </div>
  );
}

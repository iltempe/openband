// Automation lane shown under a track: draw and edit a curve for one target — a mix parameter, a
// built-in effect parameter or a plugin parameter (F22) — and choose the write mode for live recording.
// Issue #52: several lanes per track, points selected with a box and deleted, reading turned off per lane.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { AutoParam, AutoPoint, AutoTarget, Track } from '../types';
import { useStore } from '../store';
import { AUTO_PARAMS, FX_PARAMS, baseValue, laneReads, mix, nearCurve, parseTargetKey, pointsInBox, pointsOf, setPoints, setRead, sortPoints, targetKey, targetRange, type WriteMode } from '../automation';
import { getPluginParams } from '../plugins';
import { setWriteMode, useAutoWrite } from '../autoWrite';
import { BEATS_PER_BAR, clamp } from '../music';
import { useT, type MessageKey } from '../i18n';
import * as I from './Icons';

export const AUTO_H = 68;
const PAD = 6;

interface PluginParam {
  key: string;
  label: string;
  group: string;
  min: number;
  max: number;
  value: number;
}

/** The parameters of the track's plugins (loaded ones), for the lane selector. */
function usePluginParams(track: Track): PluginParam[] {
  const project = useStore((s) => s.project);
  const [list, setList] = useState<PluginParam[]>([]);
  const custom = project.instruments?.find((i) => i.id === track.instrument && (i.source === 'wam' || i.source === 'native'));
  const slots = [...(custom ? [{ slotId: null as string | null, name: custom.name }] : []), ...(track.fx?.plugins ?? []).map((s) => ({ slotId: s.id as string | null, name: s.name }))];
  const sig = slots.map((s) => s.slotId ?? 'i').join(',');
  useEffect(() => {
    let alive = true;
    void (async () => {
      const out: PluginParam[] = [];
      for (const s of slots) {
        try {
          for (const p of await getPluginParams(track.id, s.slotId ?? undefined)) out.push({ key: targetKey({ kind: 'plugin', slotId: s.slotId, paramId: p.id }), label: p.label, group: s.name, min: p.min, max: p.max, value: p.value });
        } catch {
          // not loaded yet
        }
      }
      if (alive) setList(out);
    })();
    return () => {
      alive = false;
    };
  }, [track.id, sig]);
  return list;
}

/** The automation lanes open under a track (issue #52: several at once, each its own target). */
export function AutomationLanes({ track }: { track: Track }) {
  const keys = useStore((s) => s.automationLanes[track.id]);
  if (!keys?.length) return null;
  return (
    <>
      {keys.map((k, i) => (
        <AutomationLane key={`${i}:${k}`} track={track} index={i} laneKey={k} last={i === keys.length - 1} />
      ))}
    </>
  );
}

/** Every target a track can automate now, in menu order (for "+": the next one without a lane). */
function allTargets(pluginKeys: string[]): string[] {
  return [...AUTO_PARAMS.map((p) => targetKey(mix(p.id))), ...FX_PARAMS.map((p) => targetKey({ kind: 'fx', unit: p.unit, param: p.param })), ...pluginKeys];
}

/** Open or close lanes: the track's list of shown targets. */
export function setLaneKeys(trackId: string, keys: string[]) {
  const lanes = { ...useStore.getState().automationLanes };
  if (keys.length) lanes[trackId] = keys;
  else delete lanes[trackId];
  useStore.getState().set({ automationLanes: lanes });
}

/** The px distance from the curve within which a click adds a point (elsewhere it draws a selection box). */
const ON_CURVE_PX = 8;

export function AutomationLane({ track, index, laneKey, last }: { track: Track; index: number; laneKey: string; last: boolean }) {
  const zoom = useStore((s) => s.zoom);
  const commit = useStore((s) => s.commit);
  const writeMode = useAutoWrite((s) => s.mode);
  const svgRef = useRef<SVGSVGElement>(null);
  const t = useT();
  const pluginParams = usePluginParams(track);
  // Issue #52: points selected with a box (indexes into the curve), and the box being drawn.
  const [selected, setSelected] = useState<number[]>([]);
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  // An old ("volume") or unknown key falls back to a mix lane instead of breaking the arrangement.
  const target: AutoTarget = parseTargetKey(laneKey) ?? (AUTO_PARAMS.some((p) => p.id === laneKey) ? mix(laneKey as AutoParam) : mix('volume'));
  const pp = pluginParams.find((p) => p.key === targetKey(target));
  const info = targetRange(target, pp);
  const base = baseValue(track, target) ?? pp?.value ?? info.min;
  const points = pointsOf(track, target) ?? [];
  const reads = laneReads(track, target) && track.automationRead !== false;
  const h = AUTO_H - 1;
  const yOf = (v: number) => PAD + (1 - (v - info.min) / (info.max - info.min || 1)) * (h - PAD * 2);
  const vOf = (y: number) => clamp(info.min + (1 - (y - PAD) / (h - PAD * 2)) * (info.max - info.min), info.min, info.max);
  const snap = zoom >= 22 ? 0.25 : 1;
  const keys = useStore.getState().automationLanes[track.id] ?? [];

  // The selection belongs to this curve: a new target or fewer points clear it.
  useEffect(() => setSelected([]), [laneKey]);
  useEffect(() => setSelected((sel) => sel.filter((i) => i < points.length)), [points.length]);

  const mutate = (fn: (pts: AutoPoint[]) => void, history = false) =>
    commit((d) => {
      const tr = d.tracks.find((x) => x.id === track.id)!;
      const pts = (pointsOf(tr, target) ?? []).map((p) => ({ ...p }));
      fn(pts);
      setPoints(tr, target, pts);
    }, { history });

  const deleteSelected = () => {
    const doomed = new Set(selected);
    mutate((pts) => void pts.splice(0, pts.length, ...pts.filter((_, i) => !doomed.has(i))), true);
    setSelected([]);
  };

  // Delete / Backspace remove the selected points (before the arrangement's own Delete gets the key).
  useEffect(() => {
    if (!selected.length) return;
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key === 'Escape') return setSelected([]);
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      deleteSelected();
    };
    const away = (e: PointerEvent) => !svgRef.current?.closest('.auto-row')?.contains(e.target as Node) && setSelected([]);
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', away, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', away, true);
    };
  });

  const locate = (e: { clientX: number; clientY: number; altKey?: boolean }) => {
    const r = svgRef.current!.getBoundingClientRect();
    const raw = Math.max(0, (e.clientX - r.left) / zoom);
    return { beat: e.altKey ? raw : Math.round(raw / snap) * snap, value: vOf(e.clientY - r.top) };
  };

  /** Drag point i; it can't cross its neighbours, so the order (and index) stays stable. */
  const drag = (i: number) => {
    const move = (ev: PointerEvent) => {
      const at = locate(ev);
      mutate((pts) => {
        const lo = i > 0 ? pts[i - 1].beat : 0;
        const hi = i < pts.length - 1 ? pts[i + 1].beat : Infinity;
        pts[i] = { beat: clamp(at.beat, lo, hi), value: at.value };
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  /** Issue #52: a drag away from the curve draws a box; the points inside are selected (⇧ adds). */
  const startBox = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    const x0 = e.clientX - r.left;
    const y0 = e.clientY - r.top;
    const add = e.shiftKey;
    const before = add ? selected : [];
    setSelected(before);
    const move = (ev: PointerEvent) => {
      const b = { x0, y0, x1: ev.clientX - r.left, y1: ev.clientY - r.top };
      setBox(b);
      const inside = pointsInBox(points, { fromBeat: b.x0 / zoom, toBeat: b.x1 / zoom, low: vOf(Math.max(b.y0, b.y1)), high: vOf(Math.min(b.y0, b.y1)) });
      setSelected([...new Set([...before, ...inside])]);
    };
    // The box where the pointer is let go (the browser may coalesce the last move into the release).
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (ev.clientX !== e.clientX || ev.clientY !== e.clientY) move(ev);
      setBox(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const onBackgroundDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const at = locate(e);
    // On the curve (or on an empty lane): a new point there. Elsewhere: a selection box.
    const tolerance = (ON_CURVE_PX / (h - PAD * 2)) * (info.max - info.min);
    if (points.length && !nearCurve(points, base, locate({ clientX: e.clientX, clientY: e.clientY, altKey: true }).beat, at.value, tolerance)) return startBox(e);
    setSelected([]);
    const next = sortPoints([...points, at]);
    const i = next.indexOf(at);
    mutate((pts) => {
      pts.splice(0, pts.length, ...next.map((p) => ({ ...p })));
    }, true);
    drag(i);
  };

  const setMode = (v: string) => {
    if (v === 'disabled') return void commit((d) => setRead(d.tracks.find((x) => x.id === track.id)!, target, false), { label: 'Automation off' });
    if (!laneReads(track, target)) commit((d) => setRead(d.tracks.find((x) => x.id === track.id)!, target, true), { label: 'Automation on' });
    setWriteMode(v as WriteMode);
  };

  const addLane = () => {
    const next = allTargets(pluginParams.map((p) => p.key)).find((k) => !keys.includes(k));
    if (next) setLaneKeys(track.id, [...keys, next]);
  };

  const end = 100000;
  const path = points.length
    ? [`M 0 ${yOf(points[0].value)}`, ...points.map((p) => `L ${p.beat * zoom} ${yOf(p.value)}`), `L ${end} ${yOf(points[points.length - 1].value)}`].join(' ')
    : '';
  const mark = (tg: AutoTarget) => (pointsOf(track, tg)?.length ? ' •' : '');
  const fxLabel = (unit: string, param: string) => t(`autofx.${unit}.${param}` as MessageKey);
  const groups = [...new Set(pluginParams.map((p) => p.group))];
  const shownElsewhere = (k: string) => k !== targetKey(target) && keys.includes(k);

  return (
    <div className={`auto-row ${reads ? '' : 'not-read'}`} style={{ height: AUTO_H, '--track': track.color } as CSSProperties} data-lane={targetKey(target)}>
      <div className="auto-head">
        <I.Automation width={14} height={14} />
        <select
          className="auto-target"
          value={targetKey(target)}
          onChange={(e) => setLaneKeys(track.id, keys.map((k, i) => (i === index ? e.target.value : k)))}
        >
          <optgroup label={t('auto.gMix')}>
            {AUTO_PARAMS.map((p) => (
              <option key={p.id} value={targetKey(mix(p.id))} disabled={shownElsewhere(targetKey(mix(p.id)))}>
                {t(`auto.${p.id}` as MessageKey)}
                {mark(mix(p.id))}
              </option>
            ))}
          </optgroup>
          {(['amp', 'eq', 'comp'] as const).map((unit) => (
            <optgroup key={unit} label={t(`fx.${unit}` as MessageKey)}>
              {FX_PARAMS.filter((p) => p.unit === unit).map((p) => {
                const tg: AutoTarget = { kind: 'fx', unit, param: p.param };
                return (
                  <option key={p.param} value={targetKey(tg)} disabled={shownElsewhere(targetKey(tg))}>
                    {fxLabel(unit, p.param)}
                    {mark(tg)}
                  </option>
                );
              })}
            </optgroup>
          ))}
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {pluginParams
                .filter((p) => p.group === g)
                .map((p) => (
                  <option key={p.key} value={p.key} disabled={shownElsewhere(p.key)}>
                    {p.label}
                    {mark(parseTargetKey(p.key)!)}
                  </option>
                ))}
            </optgroup>
          ))}
          {target.kind === 'plugin' && !pp && <option value={targetKey(target)}>{target.paramId}</option>}
        </select>
        <select
          className={`auto-write ${!laneReads(track, target) ? 'disabled' : writeMode !== 'off' ? 'on' : ''}`}
          value={!laneReads(track, target) ? 'disabled' : writeMode}
          onChange={(e) => setMode(e.target.value)}
          title={t('auto.writeHint')}
        >
          <option value="disabled" disabled={!points.length}>
            {t('auto.wDisabled')}
          </option>
          <option value="off">{t('auto.wOff')}</option>
          <option value="touch">{t('auto.wTouch')}</option>
          <option value="latch">{t('auto.wLatch')}</option>
        </select>
        {selected.length ? (
          <button className="mini danger auto-del" onClick={deleteSelected} title={t('auto.deleteHint')}>
            {t('auto.deleteN', { n: selected.length })}
          </button>
        ) : (
          <button className="mini" disabled={!points.length} onClick={() => mutate((pts) => void pts.splice(0), true)} title={t('auto.clearHint')}>
            {t('auto.clear')}
          </button>
        )}
        <button className="icon-btn auto-close" onClick={() => setLaneKeys(track.id, keys.filter((_, i) => i !== index))} title={t('auto.closeLane')}>
          <I.Close width={13} height={13} />
        </button>
        {last && (
          <button className="auto-add" onClick={addLane} title={t('auto.addLane')} aria-label={t('auto.addLane')}>
            +
          </button>
        )}
      </div>
      <div className="auto-lane">
        <svg ref={svgRef} className="auto-svg" height={h} onPointerDown={onBackgroundDown}>
          {points.length ? <path d={path} className="auto-curve" /> : <line x1={0} x2={end} y1={yOf(base)} y2={yOf(base)} className="auto-static" />}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={p.beat * zoom}
              cy={yOf(p.value)}
              r={5}
              className={`auto-point ${selected.includes(i) ? 'selected' : ''}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.shiftKey) return setSelected((sel) => (sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]));
                if (!selected.includes(i)) setSelected([]);
                useStore.getState().checkpoint();
                drag(i);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setSelected([]);
                mutate((pts) => void pts.splice(i, 1), true);
              }}
            >
              <title>{`${t('auto.bar')} ${(p.beat / BEATS_PER_BAR + 1).toFixed(2)} · ${formatTargetValue(target, p.value)}`}</title>
            </circle>
          ))}
          {box && <rect className="auto-box" x={Math.min(box.x0, box.x1)} y={Math.min(box.y0, box.y1)} width={Math.abs(box.x1 - box.x0)} height={Math.abs(box.y1 - box.y0)} />}
        </svg>
        {!points.length && <div className="auto-hint">{t('auto.hint')}</div>}
        {!reads && points.length > 0 && <div className="auto-off-tag">{t('auto.notRead')}</div>}
      </div>
    </div>
  );
}

/** A value as people read it: dB, Hz, %, L/R. */
export function formatTargetValue(target: AutoTarget, v: number) {
  if (target.kind === 'mix') return formatValue(target.param, v);
  if (target.kind === 'fx') {
    const u = FX_PARAMS.find((p) => p.unit === target.unit && p.param === target.param)?.units;
    return u === 'Hz' ? `${Math.round(v)} Hz` : u === 'dB' ? `${v.toFixed(1)} dB` : u === 's' ? `${Math.round(v * 1000)} ms` : target.param === 'ratio' ? `${v.toFixed(1)}:1` : `${Math.round(v * 100)}%`;
  }
  return +v.toFixed(3) + '';
}

export function formatValue(param: AutoParam, v: number) {
  if (param === 'pan') return Math.abs(v) < 0.02 ? 'C' : v < 0 ? `L${Math.round(-v * 50)}` : `R${Math.round(v * 50)}`;
  if (param === 'volume') return v <= 0.001 ? '−∞ dB' : `${(20 * Math.log10(v / 0.8)).toFixed(1)} dB`;
  return `${Math.round(v * 100)}%`;
}

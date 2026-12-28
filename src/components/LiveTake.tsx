// The take being recorded, drawn growing (issues #42, #53).
import { useEffect, useRef } from 'react';
import { useLiveTakes } from '../recording';
import { useT } from '../i18n';

/**
 * A take being recorded, growing as it comes in (issue #42): on its track, and (issue #53) on a new lane
 * under it when the track's lanes are open — `lane` places it there.
 */
export function LiveTakeView({ trackId, zoom, lane }: { trackId: string; zoom: number; lane?: { top: number; height: number; label: string } }) {
  const take = useLiveTakes((s) => s.takes.find((x) => x.trackId === trackId));
  const v = useLiveTakes((s) => s.v);
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const width = take ? Math.max(2, take.peaks.length * take.beatsPerPeak * zoom) : 0;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !take) return;
    const w = Math.round(width);
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d')!;
    g.scale(dpr, dpr);
    g.fillStyle = getComputedStyle(canvas).color;
    const mid = h / 2;
    const per = take.beatsPerPeak * zoom;
    for (let x = 0; x < w; x++) {
      const a = Math.floor(x / per);
      const b = Math.max(a + 1, Math.floor((x + 1) / per));
      let m = 0;
      for (let i = a; i < b && i < take.peaks.length; i++) if (take.peaks[i] > m) m = take.peaks[i];
      const amp = m * (mid - 1);
      g.fillRect(x, mid - amp, 1, Math.max(1, amp * 2));
    }
  }, [take, v, width, zoom]);
  if (!take) return null;
  return (
    <div className={`region audio live-take ${lane ? 'on-lane' : ''}`} style={{ left: take.start * zoom, width, ...(lane ? { top: lane.top, height: lane.height } : {}) }} aria-label={t('rec.liveTake')}>
      <div className="region-head">
        <span className="region-title">● {lane ? lane.label : t('rec.liveTake')}</span>
      </div>
      <canvas ref={ref} className="waveform region-body" />
    </div>
  );
}

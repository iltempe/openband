import { useEffect, useRef, useState } from 'react';
import { engine } from './audio/engine';

/** Calls `fn` on every animation frame while mounted. */
export function useFrame(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let id = 0;
    const loop = () => {
      ref.current();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Transport position in beats, refreshed every frame. */
export function usePosition() {
  const [pos, setPos] = useState(0);
  useFrame(() => {
    const p = engine.position;
    setPos((prev) => (Math.abs(prev - p) > 0.001 ? p : prev));
  });
  return pos;
}

/**
 * Scroll `container` alone, on one axis, so that `el` is fully in view (issue #31). Element.scrollIntoView
 * also scrolls every ancestor, even ones with overflow hidden, and pushed the whole studio sideways.
 * `inset` is the part of the container covered by sticky content at its start (a ruler, a header).
 */
export function revealIn(el: HTMLElement | null, container: HTMLElement | null | undefined, axis: 'x' | 'y', inset = 0) {
  if (!el || !container) return;
  const e = el.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  const [eStart, eEnd, cStart, cEnd] = axis === 'x' ? [e.left, e.right, c.left, c.right] : [e.top, e.bottom, c.top, c.bottom];
  const start = cStart + inset;
  let d = 0;
  if (eStart < start) d = eStart - start;
  else if (eEnd > cEnd) d = Math.min(eEnd - cEnd, eStart - start);
  if (!d) return;
  if (axis === 'x') container.scrollLeft += d;
  else container.scrollTop += d;
}

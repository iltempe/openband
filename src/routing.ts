// Busses, groups and returns (issues #16, #17): where each track's sound goes. A track's channel goes to
// the master or to a bus track (its output); it can also send to bus tracks (returns). Pure: used by the
// engine, the export, the commands and the import.
import type { Project, Track } from "./types";

type P = Pick<Project, "tracks">;

export const isBus = (t: Track | undefined): t is Track => t?.kind === "bus";

/** The bus a track's channel goes to, or null for the master (also when its output is gone). */
export function outputOf(p: P, t: Track): string | null {
  return t.output &&
    t.output !== t.id &&
    isBus(p.tracks.find((x) => x.id === t.output))
    ? t.output
    : null;
}

/** The sends of a track that reach a bus track. */
export const sendsOf = (p: P, t: Track) =>
  (t.sends ?? []).filter(
    (s) =>
      s.to !== t.id &&
      isBus(p.tracks.find((x) => x.id === s.to)) &&
      s.level > 0,
  );

/** Where a track's sound goes next: its output bus and its send busses. */
const nextOf = (p: P, t: Track) => [
  ...(outputOf(p, t) ? [outputOf(p, t)!] : []),
  ...sendsOf(p, t).map((s) => s.to),
];

/** Would routing (or sending) `from` into `to` make a loop? (A bus feeding itself, directly or not.) */
export function wouldLoop(p: P, from: string, to: string): boolean {
  if (from === to) return true;
  const seen = new Set<string>();
  const stack = [to];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === from) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const t = p.tracks.find((x) => x.id === id);
    if (t) stack.push(...nextOf(p, t));
  }
  return false;
}

/** Every bus a track's sound passes through (outputs and sends, followed to the master). */
export function bussesOf(p: P, t: Track): Set<string> {
  const out = new Set<string>();
  const stack = nextOf(p, t);
  while (stack.length) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    const b = p.tracks.find((x) => x.id === id);
    if (b) stack.push(...nextOf(p, b));
  }
  return out;
}

/**
 * Solo with busses: a soloed track is heard through its busses, so they stay open (solo-safe), and a
 * soloed bus brings in what feeds it. Returns the tracks whose channel is open when something is soloed;
 * null when nothing is.
 */
export function soloOpen(p: P): Set<string> | null {
  const soloed = p.tracks.filter((t) => t.solo);
  if (!soloed.length) return null;
  const open = new Set<string>();
  for (const t of soloed) {
    open.add(t.id);
    for (const b of bussesOf(p, t)) open.add(b);
  }
  // What feeds a soloed bus is heard too.
  for (const t of p.tracks)
    if (
      [...bussesOf(p, t)].some((b) =>
        soloed.some((s) => s.id === b && s.kind === "bus"),
      )
    )
      open.add(t.id);
  return open;
}

/** The group busses a track's channel goes through, output after output, to the master (no sends). */
function outputChain(p: P, t: Track): string[] {
  const out: string[] = [];
  for (let id = outputOf(p, t); id && !out.includes(id); ) {
    out.push(id);
    const b = p.tracks.find((x) => x.id === id);
    id = b ? outputOf(p, b) : null;
  }
  return out;
}

export interface Implied {
  /** Not soloed itself, but shown soloed: it goes into a soloed group, or a soloed track goes into it. */
  solo: Set<string>;
  /** Not muted itself, but silent: a group it goes into is muted. */
  mute: Set<string>;
}

const impliedCache = new WeakMap<Track[], Implied>();

/**
 * Issue #32: solo and mute as a console shows them through groups (outputs, not sends). Soloing a group
 * lights the solo of every track and group that goes into it, at any depth; soloing a track lights the
 * groups it goes through. The sound already works this way (soloOpen): this is what the buttons show.
 * Cached per tracks array, so every strip and header can ask.
 */
export function implied(p: P): Implied {
  const hit = impliedCache.get(p.tracks);
  if (hit) return hit;
  const solo = new Set<string>();
  const mute = new Set<string>();
  for (const t of p.tracks) {
    const chain = outputChain(p, t);
    if (t.solo) for (const b of chain) solo.add(b);
    for (const b of chain) {
      const bus = p.tracks.find((x) => x.id === b);
      if (bus?.solo) solo.add(t.id);
      if (bus?.mute) mute.add(t.id);
    }
  }
  for (const t of p.tracks) {
    if (t.solo) solo.delete(t.id);
    if (t.mute) mute.delete(t.id);
  }
  const r = { solo, mute };
  impliedCache.set(p.tracks, r);
  return r;
}

/** Tracks in the order their sound can be built: every bus after what goes into it. */
export function routeOrder(p: P): Track[] {
  const done = new Set<string>();
  const out: Track[] = [];
  const visit = (t: Track, path: Set<string>) => {
    if (done.has(t.id) || path.has(t.id)) return;
    path.add(t.id);
    for (const id of nextOf(p, t)) {
      const b = p.tracks.find((x) => x.id === id);
      if (b) visit(b, path);
    }
    done.add(t.id);
    out.unshift(t);
  };
  for (const t of p.tracks) visit(t, new Set());
  return out;
}

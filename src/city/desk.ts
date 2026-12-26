/**
 * What the player himself has put on the board, beside the case's papers: stickers, ready-made marks and the
 * marker's ink. Plain data, as the save has it; wall.ts shows it and is what it is changed with. Where each
 * thing hangs is in the case's `wall`, stickers (s<n>) and marks (m<n>) among the papers, the lowest first.
 */
import type { Pad } from './boardtools';

export type Pt = { x: number; y: number };
/** The whole cork in its own px, and one art px on it: the same in every window, so what hangs there stays. */
export const WORLD = { w: 5600, h: 3400 }, WU = 4;
/** Where the victim hangs at first: in the middle, and high, for what follows is built downwards. */
export const START: Pt = { x: WORLD.w / 2 - 128, y: 440 };

/** A mark: which one, and the paper it is stuck on, with its place there. */
export interface Stuck { id: string; on: string | null; dx: number; dy: number }
export interface Desk {
  slips: Map<string, { pad: Pad; text: string }>;
  stamps: Map<string, Stuck>;
  /** The words he made stamps of, the newest first. */
  own: string[];
  nid: number;
  /** What is drawn on the cork (`cork`) and on each paper, as pictures. */
  ink: Map<string, string>;
}
export interface DeskSave { slips: [string, { pad: Pad; text: string }][]; stamps: [string, Stuck][]; own: string[]; nid: number; ink: [string, string][] }

export const newDesk = (): Desk => ({ slips: new Map(), stamps: new Map(), own: [], nid: 1, ink: new Map() });
export const packDesk = (d: Desk): DeskSave => ({
  // (A mark on a sticker thrown away is kept only while that can be taken back.)
  slips: [...d.slips], stamps: [...d.stamps].filter(([, m]) => m.on?.[0] !== 's' || d.slips.has(m.on)), own: d.own, nid: d.nid,
  ink: [...d.ink].filter(([k]) => k[0] !== 's' || d.slips.has(k)),
});
export const unpackDesk = (s: DeskSave): Desk => ({
  slips: new Map(s.slips.map(([k, v]) => [k, { ...v }])), stamps: new Map(s.stamps.map(([k, v]) => [k, { ...v }])), own: [...s.own], nid: s.nid, ink: new Map(s.ink),
});

/** A wall kept from when it was as wide as its window: the same picture about the victim, `k` times as large. */
export function rehang(wall: [string, Pt][], k: number): [string, Pt][] {
  if (!wall.length) return [];
  const xs = wall.map(([, q]) => q.x), ys = wall.map(([, q]) => q.y);
  const v = wall.find(([key]) => key === 'v')?.[1] ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: Math.min(...ys) - 320 };
  const into = (n: number, max: number) => Math.round(Math.max(20, Math.min(max, n)));
  return wall.map(([key, q]) => [key, { x: into(START.x + (q.x - v.x) * k, WORLD.w - 380), y: into(START.y + (q.y - v.y) * k, WORLD.h - 340) }]);
}

/** One thing on the wall became another (a name on a card, now a person he knows): what was on it goes over. */
export function handOver(d: Desk, from: string, to: string) {
  for (const m of d.stamps.values()) if (m.on === from) m.on = to;
  const ink = d.ink.get(from);
  if (ink && !d.ink.has(to)) d.ink.set(to, ink);
  d.ink.delete(from);
}

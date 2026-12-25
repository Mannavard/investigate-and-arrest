/**
 * Saves: the file and where it is kept.
 *
 * The town is built from its seed the same way every time, and its people live by their plans; so a save is
 * the seed, the log of the nights past (world.ts) and, of the night in play, only what differs from that
 * build: the clock, the detective, whoever left his plan, the doors, the case, the cars, the snow
 * (night.ts says what). Tens of kilobytes, written at once.
 *
 * One file is one localStorage entry, whole: a write either happens or it does not, and the night can never
 * be ahead of the log. `city.now` is the game in play, written by itself (each minute, and as the page is
 * left); `city.slot.N` are the player's own. Loading a slot makes it the game in play and opens the page anew.
 */
import { GEN, type World } from '../world';
import type { Night } from './night';

/** The layout of a night in a file: a night of another layout is not opened (its city and log still are). */
export const FORMAT = 1;
export const SLOTS = 3;
const NOW = 'city.now';
const LOST = 'city.lost';
const slotKey = (n: number) => `city.slot.${n}`;
/** Kept by others under their own keys (caseui.ts, garage.ts), and a part of any save. */
const EXTRA = ['city.case.meta', 'city.garage'];

/** `night` null: the city between cases — the next call opens it. */
export interface SaveFile { v: number; at: number; world: World; keys: Record<string, string>; night: Night | null }
/** As saved before nights were kept: the entries alone. */
interface OldSlot { at: number; seed: number; keys: Record<string, string> }

function read(key: string): SaveFile | OldSlot | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
const isFile = (f: SaveFile | OldSlot | null): f is SaveFile => !!f && 'world' in f && f.world?.gen === GEN && Array.isArray(f.world.events) && Array.isArray(f.world.cases);

/** False: the browser gave no room; what was there before is still there. */
function write(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch (e) { console.warn(`save: ${key}, ${value.length} characters:`, e); return false; }
}

/** This page plays the game in play (not a lab's city), and is not on its way out to another: only then may it write or drop `city.now`. */
let playing = false;

export function fileOf(world: World, night: Night | null): SaveFile {
  const keys: Record<string, string> = {};
  for (const k of EXTRA) { const v = localStorage.getItem(k); if (v !== null) keys[k] = v; }
  return { v: FORMAT, at: Date.now(), world, keys, night };
}

/** The log and the entries the others read, as the file has them. */
function lay(f: { keys: Record<string, string> }, seed: number) {
  for (const k of EXTRA) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(f.keys)) localStorage.setItem(k, v);
  localStorage.setItem('city.game', String(seed));
}

/** The game in play, its entries laid out for whoever reads them; null — there is none. */
export function openNow(): SaveFile | null {
  playing = true;
  const f = read(NOW);
  if (!isFile(f)) return null;
  lay(f, f.world.seed);
  if (f.night && f.v !== FORMAT) { f.night = null; sessionStorage.setItem(LOST, '1'); }
  return f;
}
/** False: there was no room for it. */
export function keepNow(f: () => SaveFile): boolean { return !playing || write(NOW, JSON.stringify(f())); }
/** The night is over, or another game begins: nothing to come back to, and this one writes no more. */
export function dropNow() {
  if (!playing) return;
  playing = false;
  localStorage.removeItem(NOW);
}
/** The night would not open: its city and log are kept, and the page opens on the call again. */
export function dropNight(f: SaveFile) {
  playing = false;
  if (!write(NOW, JSON.stringify({ ...f, night: null }))) localStorage.removeItem(NOW);
  sessionStorage.setItem(LOST, '1');
}
/** Once after dropNight: to be said. */
export function nightLost(): boolean {
  const was = sessionStorage.getItem(LOST) === '1';
  sessionStorage.removeItem(LOST);
  return was;
}

export const saveSlot = (n: number, f: SaveFile) => write(slotKey(n), JSON.stringify(f));
/** A slot becomes the game in play; the page is to be opened anew. False: nothing there, or no room for it. */
export function loadSlot(n: number): boolean {
  const f = read(slotKey(n));
  if (!f) return false;
  if (isFile(f)) { if (!write(NOW, JSON.stringify(f))) return false; playing = false; return true; }
  if (!('seed' in f)) return false;
  playing = false;
  localStorage.removeItem(NOW);
  lay(f, f.seed);
  return true;
}

export interface SlotInfo { at: number; seed: number; night: { n: number; day: number; t: number } | null }
export function slotInfo(n: number): SlotInfo | null {
  const f = read(slotKey(n));
  if (!f) return null;
  if (isFile(f)) return { at: f.at, seed: f.world.seed, night: f.v === FORMAT ? f.night : null };
  return 'seed' in f ? { at: f.at, seed: f.seed, night: null } : null;
}

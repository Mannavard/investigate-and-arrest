/**
 * The game's world: a city built once and lived in from then on. What is saved is not the city itself —
 * generateCity(seed) builds the same streets, the same people with the same names, faces, homes, jobs
 * and ties every time — but its seed, the day it has reached, and the log of everything that has happened
 * since: the dead, the convicts, the cases. Loading lays the log over the fresh build, then lives the night.
 *
 * GEN is the generator's version: a save made by another one would rebuild into a different city, so it is
 * not loaded (a new game starts instead).
 */
import { generateCity, type City, type Job, type Person, type Place, type Status } from './gen';
import { Rng } from '../core/rng';
import { liveDay } from './life';
import { turnPast } from './past';
import { arcKey } from './story';

export const GEN = 7;

/** Something that happened in the city: from the day after `day` on, it holds. */
export type Ev =
  | { day: number; k: 'dead'; p: number; why: 'murder' | 'age' | 'gang' | /** Not settled, or put down as her own doing (ruling.ts). */ 'unclear' }
  /** Sent down: in the county jail, at the cot `cell`. */
  | { day: number; k: 'jail'; p: number; cell: { f: number; x: number; y: number }; until?: number }
  /** Out of jail, home again (or out of town if he has none). */
  | { day: number; k: 'free'; p: number }
  /** Gone from the district: moved away, released and gone. */
  | { day: number; k: 'away'; p: number }
  /** What a and b are to each other now (a's word for b, b's for a): fell out, made up, owes, an affair, divorced. */
  | { day: number; k: 'tie'; a: number; b: number; ab: string; ba: string }
  /** Moved to another home in the district (a flat no one lives in). */
  | { day: number; k: 'move'; p: number; unit: number }
  /** Lost his job, or found one. */
  | { day: number; k: 'job'; p: number; job: Job | null; status: Status }
  /** Hurt: in a hospital bed until night `until`. */
  | { day: number; k: 'hurt'; p: number; until: number }
  /** Bad blood between gangs a < b set to `level`. */
  | { day: number; k: 'feud'; a: number; b: number; level: number }
  /** A story between two people grows a step (story.ts): `a` has the reason, `b` is who it is against; `w` saw it. */
  | { day: number; k: 'step'; a: number; b: number; m: import('./case').Motive; i: number; w: number[] }
  /** What the police bulletin says about the day: a fight, a robbery, an arrest, a death. Changes nothing. */
  | { day: number; k: 'news'; text: string };

export interface CaseRec {
  n: number;
  /** The night it happened. */
  day: number;
  victim: number;
  killer: number;
  /** null while the case is open. */
  verdict: 'guilty' | 'lost' | null;
  /** Why (the killer's motive; 'stranger' for a stranger's case). */
  motive?: string;
  /** Where the convict sits: the route on the board leads to the tier outside it. */
  tier?: { f: number; x: number; y: number };
  /** By which number of the deck it was made (deck.ts): it is laid out by the same again. None: see `hands` and `past`. */
  made?: number;
  /** The cards it was made of: the next ones are to be different. */
  cards?: import('./deck').Played;
  /** Made since the killers' hands were told apart (hand.ts); none: laid out as the old ones were. */
  hands?: boolean;
  /** Made by the people's history (secret.ts); none: without it. */
  past?: boolean;
  /** Put down as a suicide, right or wrong (ruling.ts): nobody has told the detective which. */
  ruled?: 'suicide';
  /** Wrongly: who cannot get over it, and why (own.ts). He rings up in the next case. */
  doubt?: import('./own').Doubt;
  /** He was missing and has been found: what whoever asked was told, with whom he was, and why he had gone (lost.ts). */
  found?: { told: 'address' | 'alive'; asker: number; host: number; why: string; about?: number };
  /** He was kept somewhere and got out alive (rescue.ts); the killer is he who kept him. */
  saved?: true;
  /** How long he got. */
  years?: number;
  /** Whom the detective gave his word not to touch, for a name (missing.ts). He remembers it. */
  word?: number;
  /** The gang's chief who rang the shooter up, once the detective has seen the call (order.ts). */
  order?: import('./order').Kept;
}

/** `sim`: the days before it have been lived (their events are in the log). */
export interface World {
  gen: number; seed: number; day: number; sim: number; events: Ev[]; cases: CaseRec[];
  /** What the department has learned about people, by person id (dossier.ts). */
  dossier?: Record<number, import('./dossier').Dos>;
  /** The officers killed at the detective's arrests. */
  fallen?: Fallen[];
  /** Gus has said goodbye and put his notebook into the detective's hands. */
  book?: true;
}
export interface Fallen { name: string; day: number; /** The case. */ n: number }

const key = (seed: number) => `city.world.${seed}`;
const GAME = 'city.game';

/** The world of this seed as saved, or a new one: the city on its first night. */
export function openWorld(seed: number): World {
  try {
    const w = JSON.parse(localStorage.getItem(key(seed)) ?? 'null') as World | null;
    if (w && w.gen === GEN && w.seed === seed && Array.isArray(w.events) && Array.isArray(w.cases)) return w;
  } catch { /* a broken save is a new game */ }
  return { gen: GEN, seed, day: 0, sim: 0, events: [], cases: [] };
}

/** The world the game is in (the last one played), or a new city. */
export function openGame(): World {
  const seed = Number(localStorage.getItem(GAME));
  return openWorld(Number.isFinite(seed) && seed > 0 ? seed : newSeed());
}

export function newSeed(): number { return 1 + Math.floor(Math.random() * 2_000_000_000); }

export function saveWorld(w: World) {
  localStorage.setItem(key(w.seed), JSON.stringify(w));
  localStorage.setItem(GAME, String(w.seed));
}

/** A new game: a new city, nothing has happened in it yet. The old one's save is dropped. */
export function newGame(): World {
  const old = Number(localStorage.getItem(GAME));
  if (old) localStorage.removeItem(key(old));
  // The department's score belongs to the old city too (caseui's META_KEY).
  localStorage.removeItem('city.case.meta');
  // … and so do the money and the car (garage.ts).
  localStorage.removeItem('city.garage');
  const w: World = { gen: GEN, seed: newSeed(), day: 0, sim: 0, events: [], cases: [] };
  saveWorld(w);
  return w;
}

/** The world in play. Set once by main, read by the case and the board. */
let current: World | null = null;
export const world = () => current!;
export function setWorld(w: World) { current = w; }

/**
 * The city of `w` on night `day`: built from the seed, the log up to that night laid over, the night lived.
 * Days not lived yet are lived now, one by one, by the city's own rules (life.ts), and go into the log.
 */
export function buildCity(w: World, day: number): City {
  const city = generateCity(w.seed, day, (city) => {
    const sim = w.sim ?? 0;
    const upTo = Math.min(day, sim);
    for (const e of w.events) if (e.day < upTo) applyEvent(city, e);
    for (let d = upTo; d < day; d++) {
      // What the player's cases left that day (the dead, the convicts), then the rest of the day.
      for (const e of w.events) if (e.day === d) applyEvent(city, e);
      if (d < sim) continue;
      for (const e of liveDay(city, w.seed, d)) { w.events.push(e); applyEvent(city, e); }
    }
    if (day > sim) w.sim = day;
  });
  if (current === w) saveWorld(w);
  return city;
}

/** Out of the district's evenings: off the map, out of every list a case or a night draws from. */
function takeOut(city: City, p: Person, gone: Person['gone']) {
  if (p.home !== null) {
    const u = city.units[p.home];
    u.residents = u.residents.filter((id) => id !== p.id);
  }
  p.resident = false;
  p.job = null;
  p.work = null;
  p.gone = gone;
  p.cell = undefined;
  p.stays = [{ place: { k: 'edge', x: city.exits[0].x, y: city.exits[0].y, what: 'вне района' }, until: Infinity }];
  p.appears = Infinity;
}

/** Every event before night `day`, in order. Ties stay in the people's own lists: a widow still has a husband, dead. */
export function applyLog(city: City, events: Ev[], day: number) {
  for (const e of events) if (e.day < day) applyEvent(city, e);
}

/** What a and b call each other: set, or replaced. */
function tie(a: Person, b: Person, ab: string, ba: string) {
  a.links = a.links.filter((l) => l.to !== b.id);
  b.links = b.links.filter((l) => l.to !== a.id);
  if (ab) a.links.push({ to: b.id, kind: ab });
  if (ba) b.links.push({ to: a.id, kind: ba });
}

export function applyEvent(city: City, e: Ev) {
  const jail = city.buildings.find((b) => b.kind === 'prison');
  if (e.k === 'news') return;
  turnPast(city, e);
  if (e.k === 'feud') { city.feud[`${e.a}-${e.b}`] = e.level; return; }
  if (e.k === 'step') {
    city.steps.push(e);
    city.arcs[arcKey(e.a, e.b)] = { m: e.m, a: e.a, b: e.b, n: e.i + 1 };
    return;
  }
  if (e.k === 'tie') {
    const a = city.people[e.a], b = city.people[e.b];
    if (a && b) tie(a, b, e.ab, e.ba);
    // What they are to each other changed: whatever story there was between them starts over.
    delete city.arcs[arcKey(e.a, e.b)];
    return;
  }
  const p = city.people[e.p];
  if (!p) return;
  if (e.k === 'dead' || e.k === 'away') takeOut(city, p, e.k === 'dead' ? 'dead' : 'away');
  else if (e.k === 'move') {
    if (p.home !== null) { const u = city.units[p.home]; u.residents = u.residents.filter((id) => id !== p.id); }
    p.home = e.unit;
    if (!city.units[e.unit].residents.includes(p.id)) city.units[e.unit].residents.push(p.id);
  } else if (e.k === 'hurt') {
    p.hurt = e.until;
  } else if (e.k === 'job') {
    p.job = e.job;
    p.status = e.status;
  } else if (e.k === 'jail' && jail) {
    // Whoever the city put on that cot is elsewhere now: the convict has it.
    for (let i = 0; i < city.base; i++) {
      const q = city.people[i];
      if (q !== p && q.cell && q.cell.f === e.cell.f && q.cell.x === e.cell.x && q.cell.y === e.cell.y) takeOut(city, q, 'away');
    }
    const home = p.home;
    takeOut(city, p, 'jail');
    p.home = home;
    p.inmate = 0;
    p.term = e.until;
    const what = `заключённ${p.sex === 'm' ? 'ый' : 'ая'}: ${jail.name}`;
    const fl = jail.floors[e.cell.f];
    const ri = fl.room[e.cell.y * jail.w + e.cell.x];
    const cot = fl.furn.find((q) => q.kind === 'cot' && q.x === e.cell.x && q.y === e.cell.y);
    p.cell = { k: 'in', b: jail.id, f: e.cell.f, x: e.cell.x, y: e.cell.y, unit: ri >= 0 ? fl.rooms[ri].unit : -1, what, pose: 'lie', side: cot?.side } as Place & { k: 'in' };
  } else if (e.k === 'free') {
    p.cell = undefined;
    p.inmate = undefined;
    p.gone = undefined;
    p.term = undefined;
    p.status = p.age >= 67 ? 'пенсионер' : 'безработный';
    if (p.home !== null && city.units[p.home]) {
      p.resident = true;
      if (!city.units[p.home].residents.includes(p.id)) city.units[p.home].residents.push(p.id);
    } else takeOut(city, p, 'away');
  }
}

/** The cot of a cell place (a stand at its bars or the cot itself): what a 'jail' event keeps. */
export function cotOf(city: City, at: Place & { k: 'in' }): { f: number; x: number; y: number } | null {
  const b = city.buildings[at.b];
  const fl = b.floors[at.f];
  const ri = fl.room[Math.floor(at.y) * b.w + Math.floor(at.x)];
  const cot = fl.furn.find((q) => q.kind === 'cot' && fl.room[q.y * b.w + q.x] === ri);
  return cot ? { f: at.f, x: cot.x, y: cot.y } : null;
}

/** How many nights pass before the next case: the city goes on in between. */
export function gapAfter(w: World, n: number): number {
  return new Rng(w.seed * 31 + n * 7).int(2, 6);
}

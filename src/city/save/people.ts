/**
 * Saves: the people. Everyone's day follows from the city and the hour, so only those the game has turned from
 * their plan are kept (talked to, called to the door, arrested): a few dozen out of thousands.
 */
import type { Car, City, Person, Seg } from '../gen';
import { letGo, realize, strayed } from '../move';
import { packSegs, unpackSegs, type SegSave } from './pack';

export interface PersonSave {
  id: number;
  s?: SegSave[];
  /** The plan he goes back to from the door: his own first one (0), or as it was by then. */
  away?: SegSave[] | 0;
  held?: number;
  inmate?: number;
}

export function savePeople(city: City, carId: (c: Car) => number): PersonSave[] {
  const out: PersonSave[] = [];
  for (const p of city.people) {
    const off = strayed(p, p.segs);
    if (!off && p.held === undefined) continue;
    const s: PersonSave = { id: p.id };
    if (off) s.s = packSegs(p.segs!, carId);
    if (p.away) s.away = strayed(p, p.away) ? packSegs(p.away, carId) : 0;
    if (p.held !== undefined) s.held = p.held;
    if (off && p.inmate !== undefined) s.inmate = p.inmate;
    out.push(s);
  }
  return out;
}

/** `now`: whoever he was talking to goes on from here, the talk is over. */
export function loadPeople(city: City, saved: PersonSave[], carOf: (id: number) => Car | undefined, now: number) {
  for (const s of saved) {
    const p = city.people[s.id];
    if (s.away !== undefined) p.away = s.away === 0 ? realize(city, p) : unpackSegs(s.away, carOf);
    if (s.s) p.segs = unpackSegs(s.s, carOf);
    if (s.inmate !== undefined) p.inmate = s.inmate;
    if (s.held !== undefined) { p.held = s.held; letGo(city, p, now); }
  }
}

/** One timeline kept aside for a person (an arrested man's own evening): null — his first plan. */
export const saveAside = (p: Person, segs: Seg[] | null, carId: (c: Car) => number) => (segs && strayed(p, segs) ? packSegs(segs, carId) : null);
export const loadAside = (city: City, p: Person, s: SegSave[] | null, carOf: (id: number) => Car | undefined) => (s ? unpackSegs(s, carOf) : planOf(city, p));
/** His first plan, whatever he is doing now. */
function planOf(city: City, p: Person): Seg[] {
  const now = p.segs;
  p.segs = null;
  const plan = realize(city, p);
  p.segs = now ?? plan;
  return plan;
}

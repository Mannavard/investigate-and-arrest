/**
 * Saves: what of a night in play a file keeps, piece by piece; each piece is made and read by whoever owns the
 * live thing (squad.ts, garage.ts, caseui.ts …), main.ts gathers them. Plain data: people, doors, cars go by
 * their numbers.
 *
 * Not kept, being nothing lost: menus and windows, a line half said, doors held open for whoever walks
 * through, cars' turns at a stop sign, sparks and shakes.
 */
import type { AnimalSave } from '../animals';
import type { CaseSave } from '../caseui';
import type { TaxiSave } from '../game/taxi';
import type { TrafficSave } from '../core/traffic';
import type { GarageSave } from '../game/garage';
import type { UnitSave } from '../game/squad';
import type { City } from '../gen';
import type { Case } from '../case';
import type { PersonSave } from './people';

export interface DetSave { x: number; y: number; b: number; f: number; half: boolean; dx: number; dy: number; phase: number; torch: boolean; seat: { x: number; y: number; talk?: boolean } | null }
/** Whoever stands at his door, as main.ts has it. */
export interface AnswerSave { d: string; p: number; unit: number; at: { f: number; x: number; y: number }; let: boolean; shut: boolean; wasLocked: boolean; intro: boolean; asked: number[] }

export interface Night {
  /** The case, and the night of the city it is on: the build the rest is laid over. */
  n: number;
  day: number;
  kind?: string | null;
  /** What that build came out as: another version of the game may build another night from the same seed. */
  stamp: string;
  t: number;
  /** Game seconds an action took that the town has yet to catch up with. */
  skip: number;
  zoom: number;
  det: DetSave;
  /** Doors that are not as they were at the start: [number, state, …] (doors.ts). */
  doors: number[];
  kicks: [string, number][];
  knocked: string[];
  answer: AnswerSave | null;
  roused: { unit: number; b: number; f: number; ps: number[] } | null;
  people: PersonSave[];
  units: UnitSave[];
  kase: CaseSave | null;
  taxi: TaxiSave;
  garage: GarageSave;
  traffic: TrafficSave;
  animals: AnimalSave[];
  snow: { depth: string; tractors: number[] } | null;
  /** Rooms he has put the light on in (switches.ts). None: a save from before there were switches. */
  lamps?: string[];
}

/** The build in a few characters: everyone's plans, the doors, the case. */
export function stampOf(city: City, k: Case | null, doors: number): string {
  let h = 17;
  const mix = (n: number) => { h = Math.imul(h ^ (n | 0), 0x5bd1e995); h ^= h >>> 15; };
  mix(city.buildings.length); mix(city.units.length); mix(city.parked.length); mix(doors);
  for (const p of city.people) {
    mix(p.home ?? -1);
    // A call in the middle of a stay moves nobody: nights saved before there were any are the same nights.
    for (const s of p.stays) if (!s.call) { mix(s.until * 8); mix(s.place.x * 64); mix(s.place.y * 64); mix(s.place.k === 'in' ? s.place.b * 16 + s.place.f : -1); }
  }
  if (k) { for (const n of [k.victim.id, k.killer.id, k.unit.id, k.call, k.tk, k.clues.length]) mix(n); for (const c of k.clues) { mix(c.x * 64); mix(c.y * 64); } }
  return `${city.people.length}.${(h >>> 0).toString(36)}`;
}

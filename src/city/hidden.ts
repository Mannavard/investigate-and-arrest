/**
 * One who is missing and will not be found alive (the other way lost.ts can end). He owed the man, or had fallen out with
 * him, and went to his door the evening before last to have it over. He never came out. The other then did what is done
 * so that nobody should look for the dead: went with his keys to his home for the bag, took his money out of the bank's
 * machine, put his phone out in the street, and when it was late took him to the woods on a sled. It has snowed since.
 *
 * So everything that says he went away is there as in lost.ts, only it was not he who did it, and it was later: he had gone
 * in at that door by then. That is what the detective has to see (hunt.ts). The evening is walked in the town of then like
 * any other, and the cameras and the neighbours have it.
 *
 * Draft wording.
 */
import { Rng } from '../core/rng';
import { during, homeAt, type Case } from './case';
import { standBy } from './crew';
import { blockAt, streetLabel, streetNear, type City, type Person, type Place, type Stay } from './gen';
import { GOES, TILL, calm, deal, made, reasonOf, type Ground, type Hours, type Reason } from './lost';
import { locate, realize } from './move';
import { layMoved, parkAddress, parkSpots, spotFor, type Moved } from './moved';
import { owes, pastOf } from './past';
import { eyes, onTape } from './tape/passes';

export interface Dead {
  /** When he was killed, at the other's home. */
  tk: number;
  /** The other: out with his keys; at his home from and till; home again with the bag; home for good, the sled put away. */
  went: number; in: number; from: number; back: number; home: number;
  /** Where he lies, and the trip there; the tracks are long under the snow. */
  lie: Moved;
  /** The floor that has been washed: the town's tiles. */
  stain: { b: number; f: number; x: number; y: number };
  /** The sled has been heard of or seen (hunt.ts): people can be asked about it. */
  sled?: boolean;
}

/** So long he is in the dead one's home. */
const FETCH = 6 * 60;

/** Null: nobody in this town could come to it so. */
export function dealHidden(city: City, n: number, past: () => City): Case | null {
  const d = deal(city, n, past);
  if (!d) return null;
  const P = city.people, able = (V: Person, H: Person | undefined): H is Person => !!H && d.here(H) && d.alone(H) && H.age >= 18 && H.age <= 68 && city.units[H.home!].b !== city.units[V.home!].b;
  const pairs: { V: Person; H: Person; why: Reason }[] = [];
  // What stands between two people of this town already comes first.
  for (const V of d.all) for (const t of pastOf(city, V).ties) {
    const H = P[t.to], why: Reason | null = t.sort === 'debt' && owes(t.kind) ? 'debt' : t.sort === 'quarrel' ? 'quarrel' : null;
    if (why && able(V, H)) pairs.push({ V, H, why });
  }
  // Else one of his own had lent him something.
  for (const V of d.all) if (reasonOf(city, V)) for (const { q: H } of d.hosts(V, null)) if (able(V, H)) pairs.push({ V, H, why: 'debt' });
  for (const { V, H, why } of pairs) {
    const asker = d.asker(V, H, H), k = asker && made(city, d.then, n, V, H, asker, { why, about: H }, d.bank, d.police, killed);
    if (k) return k;
  }
  return null;
}

/** He goes straight there; the rest is the other's evening. */
function killed(g: Ground): Hours | null {
  const { then, v, h, V, H, b, hb, out, atm, guest, rng } = g, u = then.units[H.home!];
  const W = g.walk(b.door, hb.door), Wb = g.walk(b.door, out), Wh = g.walk(out, hb.door), spot = spotFor(then, hb, new Rng(`grove ${then.seed} ${H.id}`));
  if (!W || !Wb || !Wh || !spot || guest.k !== 'in' || W > 1500 || Wb + Wh > 2400) return null;
  const Ws = g.walk(hb.door, spot), room = (ri: number) => hb.floors[guest.f].rooms[ri].unit === u.id;
  const floor = standBy(hb, guest.f, hb.x + guest.x + 0.5, hb.y + guest.y + 0.5, 1, room);
  if (!floor) return null;
  const was = h.stays, st = realize(then, h).filter((s) => s.k === 'stay');
  const own = st.flatMap((s) => (s.place.k === 'in' && s.place.unit === H.home && calm(s.place) ? [s.place] : []))[0] ?? { ...guest, what: 'дома' };
  const inside: Place = { ...(realize(then, v).flatMap((s) => (s.k === 'stay' && s.place.k === 'in' && s.place.unit === V.home ? [s.place] : []))[0] ?? { k: 'in', b: b.id, f: then.units[V.home!].floor, x: b.door.x - b.x, y: b.door.y - b.y, unit: V.home! }), act: undefined, what: 'в чужом доме' } as Place;
  const grove: Place = { k: 'out', x: spot.x + 0.5, y: spot.y + 0.5, what: 'в роще' };
  for (const go of rng.shuffle(GOES.slice())) {
    const come = go + W + 60, tk = come + rng.int(12, 25) * 60, went = tk + rng.int(9, 15) * 60, left = went + W + FETCH + 60, money = left + Wb + 150, back = money + Wh + 60, away = back + rng.int(12, 20) * 60, off = away + Ws + 7 * 60;
    if (off + Ws > TILL - 600 || !during(come - 600, tk, (t) => homeAt(then, h, t, false))) continue;
    const i = st.findIndex((s) => s.t0 <= tk && tk < s.t1), head = g.head(go);
    if (i < 0 || !head) continue;
    v.stays = [...head, { place: guest, until: Infinity }];
    h.stays = [...was.slice(0, i), { place: was[i].place, until: went }, { place: inside, until: left }, { place: atm, until: money }, { place: own, until: away }, { place: grove, until: off }, { place: { ...own }, until: Infinity }] as Stay[];
    v.segs = h.segs = null;
    const hours = check(g, hb, spot, grove, inside, go, tk);
    if (hours) { hours.dead!.stain = { b: hb.id, f: floor.f, x: hb.x + floor.x + 0.5, y: hb.y + floor.y + 0.5 }; return hours; }
    g.undo();
  }
  return null;
}
function check(g: Ground, hb: Ground['hb'], spot: { x: number; y: number }, grove: Place, inside: Place, go: number, tk: number): Hours | null {
  const { then, v, h, atm, guest } = g, segs = realize(then, v).filter((s) => s.k === 'stay'), all = realize(then, h), his = all.filter((s) => s.k === 'stay');
  const q = segs.find((s) => s.place === guest), at = (p: Place) => his.findIndex((s) => s.place === p), i = at(inside), m = at(atm), w = at(grove);
  if (!q || i < 1 || m !== i + 1 || w !== m + 2 || his.length !== w + 2 || q.t0 > tk - 300) return null;
  const from = his[i].t1, off = Math.round(from + 75), street = locate(then, h, off), home = his[w + 1].t0;
  if (street.b >= 0 || home > TILL - 120) return null;
  // He is to be seen going in; the other coming out of his door, with the bag, and with the sled.
  const cams = eyes(then, -1), way = onTape(then, cams, v, go - 60, q.t0 + 60), trip = onTape(then, cams, h, his[i - 1].t1 - 60, home + 60), out = his[w - 1].t1;
  const seen = (a: number, b: number) => trip.some((x) => x.eye.cross && x.face && x.t > a && x.t < b);
  if (!way.some((x) => x.eye.cross && x.face) || !way.some((x) => x.into === hb.id) || !seen(from, his[w - 1].t0) || !seen(out, his[w].t0)) return null;
  const was = g.before(segs, segs.indexOf(q) - 1, go), lie = layMoved(then, new Rng(`lie ${then.seed} ${h.id}`), hb, all, grove);
  if (!was || !lie) return null;
  return {
    ...was, go: Math.round(segs[segs.indexOf(q) - 1].t1), there: Math.round(q.t0), atm: Math.round(his[m].t0 + 60), off: { t: off, street: streetLabel(streetNear(then, street.x, street.y)) },
    dead: { tk, went: Math.round(his[i - 1].t1), in: Math.round(his[i].t0), from: Math.round(from), back: Math.round(his[w - 1].t0), home: Math.round(home), lie: { ...lie, sled: { got: Math.round(out), there: Math.round(out) } }, stain: { b: hb.id, f: 0, x: spot.x, y: spot.y } },
  };
}

// ---- on the recordings ----

const deadOf = (k: Pick<Case, 'lost'>) => k.lost?.dead;
/** With the missing one's bag: himself, where he went off with it; else the one who fetched it. */
export function bagOf(k: Pick<Case, 'lost' | 'victim' | 'killer'>, p: Person, t: number): boolean {
  const L = k.lost, d = deadOf(k);
  return !!L && !L.held && !L.bare && (d ? p.id === k.killer.id && t >= d.from - 1 && t < d.back : p.id === k.victim.id && t >= L.go - 1);
}
/** Pulling the sled that night. The people of then are others than tonight's: by number. */
export function pullsOf(k: Pick<Case, 'lost' | 'killer'>, p: Person, t: number): 'full' | 'empty' | null {
  const d = deadOf(k);
  return !d || !!k.lost?.held || p.id !== k.killer.id || t < d.lie.out || t > d.home ? null : t < d.lie.laid ? 'full' : t >= d.lie.off ? 'empty' : null;
}

// ---- where to look ----

export interface Grove { id: string; name: string; x: number; y: number }
let groves: { city: City; all: Grove[] } | null = null;
/** The parks and the woods of the town: where one could be left. */
export function grovesOf(city: City): Grove[] {
  if (groves?.city === city) return groves.all;
  const by = new Map<string, { x: number; y: number }[]>();
  for (const p of parkSpots(city)) { const id = groveAt(p); by.set(id, [...(by.get(id) ?? []), p]); }
  const all = [...by].map(([id, at]) => {
    const x = at.reduce((s, p) => s + p.x, 0) / at.length, y = at.reduce((s, p) => s + p.y, 0) / at.length;
    return { id, name: parkAddress(city, x, y), x, y };
  });
  // Two along one street are told apart by where they are in the town.
  for (const g of all.filter((x) => all.some((o) => o !== x && o.name === x.name))) { const o = all.find((x) => x.id !== g.id && x.name === g.name); if (o) { const up = g.y < o.y; g.name += up ? ', северный' : ', южный'; o.name += up ? ', южный' : ', северный'; } }
  groves = { city, all };
  return all;
}
export const groveAt = (p: { x: number; y: number }) => { const b = blockAt(Math.floor(p.x), Math.floor(p.y))!; return `${b.bx}:${b.by}`; };
export const groveOf = (city: City, d: Dead) => { const id = groveAt(d.lie); return grovesOf(city).find((x) => x.id === id)!; };

/**
 * One who is missing and is kept somewhere against his will (the third way lost.ts can end). He owed the man, who came for him the
 * evening before last: the two went to the bank's machine, he took out all there was, it was not enough, and the other
 * put him into a flat where nobody lives. His telephone was put out on the way. Since then he is brought food there
 * every evening. Whoever is close to him has had a call: the money by six in the morning, and not a word to the police.
 *
 * It begins as the other two do. The bag has stayed at home here, but it may stay there in lost.ts as well; the
 * money, the telephone and the door at the end of it are the same. What tells it apart is that nobody lives behind
 * that door, that somebody goes there with food, and the call.
 *
 * Tonight is laid here too: the visit with the food, and what is done at six if nobody has come by then. From there on
 * it is a killing like the one of hidden.ts (hunt.ts). How he is got out of there is rescue.ts.
 *
 * Draft wording.
 */
import { Rng } from '../core/rng';
import { homeAt, type Case } from './case';
import { standBy } from './crew';
import { guestPlace, streetLabel, streetNear, type City, type Person, type Place, type Stay, type Unit } from './gen';
import type { Dead } from './hidden';
import { GOES, TILL, calm, deal, made, reasonOf, type Ground, type Hours } from './lost';
import { findPath, locate, realize } from './move';
import { layMoved, spotFor } from './moved';
import { owes, pastOf } from './past';
import { SPEED } from './gen';
import { eyes, onTape } from './tape/passes';

/** By this hour the money was to be there: six in the morning. */
export const DEADLINE = 30 * 3600;

type Trip = { from: number; in: number; out: number };
export interface Held {
  /** That evening: when he left him there alone, and when he came again with food. */
  left: number; food: Trip;
  /** The same tonight. */
  visit: Trip;
  /** What becomes of him if nobody has come by then. */
  late: Dead;
  /** Where he waits at the station once he is out of there. */
  seat: Place & { k: 'in' };
}

/** Homes nobody lives in, the detective's own aside: the one nearest to the station (main.ts). */
function emptyFlats(city: City, then: City): Unit[] {
  const pol = city.buildings.find((b) => b.kind === 'police')!.door, far = (u: Unit) => { const d = city.buildings[u.b].door; return Math.hypot(d.x - pol.x, d.y - pol.y); };
  const all = city.units.filter((u) => u.kind === 'flat' && !u.residents.length && !then.units[u.id].residents.length && city.buildings[u.b].kind === 'flat').sort((a, b) => far(a) - far(b));
  // Which one is his goes by the scene's house too: neither of the nearest two houses, then.
  const own = [...new Set(all.map((u) => u.b))].slice(0, 2);
  return all.filter((u) => !own.includes(u.b));
}

/** Null: nobody in this town could come to it so. */
export function dealHeld(city: City, n: number, past: () => City): Case | null {
  const d = deal(city, n, past);
  if (!d) return null;
  const P = city.people, flats = emptyFlats(city, d.then), rng = new Rng(`held ${city.seed} ${n}`);
  const able = (V: Person, H: Person | undefined): H is Person => !!H && d.here(H) && d.alone(H) && H.age >= 18 && H.age <= 68 && city.units[H.home!].b !== city.units[V.home!].b;
  const pairs: { V: Person; H: Person }[] = [];
  for (const V of d.all) for (const t of pastOf(city, V).ties) if (t.sort === 'debt' && owes(t.kind) && able(V, P[t.to])) pairs.push({ V, H: P[t.to] });
  for (const V of d.all) if (reasonOf(city, V)) for (const { q: H } of d.hosts(V, null)) if (able(V, H)) pairs.push({ V, H });
  const door = (p: Person) => city.buildings[city.units[p.home!].b].door;
  for (const { V, H } of pairs) {
    const asker = d.asker(V, H, H);
    if (!asker) continue;
    const near = flats.filter((u) => u.b !== city.units[V.home!].b && u.b !== city.units[H.home!].b && u.b !== city.units[asker.home!].b).map((u) => ({ u, far: Math.hypot(city.buildings[u.b].door.x - door(H).x, city.buildings[u.b].door.y - door(H).y) })).filter((x) => x.far < 110);
    for (const { u } of rng.shuffle(near).slice(0, 6)) {
      const was = [V, H, asker].map((p) => ({ p, stays: p.stays, appears: p.appears })), k = made(city, d.then, n, V, H, asker, { why: 'debt', about: H }, d.bank, d.police, keeps, u);
      if (k && k.lost!.saw.length && tonight(city, k)) return k;
      for (const x of was) { x.p.stays = x.stays; x.p.segs = null; x.p.appears = x.appears; }
    }
  }
  return null;
}

/** The two of them to the machine and to the empty flat; then he goes home, and comes again with food. */
function keeps(g: Ground): Hours | null {
  const { then, v, h, H, b, hb, out, atm, guest, rng } = g, own0 = then.buildings[then.units[H.home!].b];
  if (guest.k !== 'in') return null;
  const at = (x: number, y: number, what: string): Place => ({ k: 'out', x, y, what }), side = b.front === 'S' ? 1 : -1;
  const by = at(b.door.x + 1, b.door.y + side, 'ждёт у входа'), next = at(out.x + 1, out.y, 'у банкомата');
  const W0 = g.walk(own0.door, { x: b.door.x + 1, y: b.door.y + side }), W1 = g.walk(b.door, out), W2 = g.walk(out, hb.door), W3 = g.walk(hb.door, own0.door);
  if (!W0 || !W1 || !W2 || !W3 || W1 + W2 > 2400 || W3 > 1200 || W0 > 1800) return null;
  const stand = standBy(hb, guest.f, hb.x + guest.x + 0.5, hb.y + guest.y + 0.5, 1.2, (ri) => hb.floors[guest.f].rooms[ri].unit === guest.unit);
  if (!stand) return null;
  const den: Place = { k: 'in', b: hb.id, f: stand.f, x: stand.x, y: stand.y, unit: guest.unit, what: 'в пустой квартире' }, again = { ...den };
  const st = realize(then, h).filter((s) => s.k === 'stay'), was = h.stays;
  // A place of its own, to be told from where he sat before.
  const own: Place = st.flatMap((s) => (s.place.k === 'in' && s.place.unit === H.home && calm(s.place) ? [{ ...s.place }] : []))[0] ?? { ...guestPlace(then, H.home!, 'дома'), what: 'дома' };
  for (const go of rng.shuffle(GOES.slice())) {
    const leave = go - W0 - 300, i = st.findIndex((s) => s.t0 <= leave && leave < s.t1);
    if (go + W1 + W2 + 3 * W3 + 4500 > TILL || i < 0 || !homeAt(then, h, leave, false)) continue;
    const head = g.head(go);
    if (!head) continue;
    v.stays = [...head, { place: atm, until: go + W1 + 210 }, { place: guest, until: Infinity }];
    v.segs = null;
    const all = realize(then, v), segs = all.filter((s) => s.k === 'stay'), m = segs.find((s) => s.place === atm), q = segs.find((s) => s.place === guest), off0 = all.find((s) => s.k === 'walk' && s.t0 >= go - 1);
    if (!m || !q || !off0) { g.undo(); continue; }
    // A step behind him all the way.
    const left = Math.round(q.t0 + rng.int(9, 14) * 60), home = left + W3 + 90, from = Math.round(home + rng.int(20, 32) * 60);
    h.stays = [...was.slice(0, i), { place: was[i].place, until: leave }, { place: by, until: off0.t0 + 4 }, { place: next, until: m.t1 + 4 }, { place: den, until: left }, { place: own, until: from }, { place: again, until: from + W3 + 90 + 9 * 60 }, { place: { ...own }, until: Infinity }] as Stay[];
    h.segs = null;
    const hours = check(g, { atm, by, next, den, again, own }, go);
    if (hours) return hours;
    g.undo();
  }
  return null;
}
function check(g: Ground, p: Record<'atm' | 'by' | 'next' | 'den' | 'again' | 'own', Place>, go: number): Hours | null {
  const { then, v, h, hb, guest } = g, segs = realize(then, v).filter((s) => s.k === 'stay'), his = realize(then, h).filter((s) => s.k === 'stay');
  const m = segs.find((s) => s.place === p.atm)!, q = segs.find((s) => s.place === guest)!, [by, next, den, own, again] = [p.by, p.next, p.den, p.own, p.again].map((x) => his.find((s) => s.place === x));
  if (!by || !next || !den || !own || !again) return null;
  // He is there before him, and keeps up with him.
  if (by.t0 > go || Math.abs(next.t0 - m.t0) > 40 || Math.abs(den.t0 - q.t0) > 60) return null;
  const off = Math.round(m.t1 + 45), w = locate(then, v, off), end = his[his.length - 1].t0;
  if (w.b >= 0 || end > TILL - 120) return null;
  const cams = eyes(then, -1), way = onTape(then, cams, v, go - 60, q.t0 + 60), trip = onTape(then, cams, h, own.t1 - 60, again.t0 + 60);
  if (!way.some((x) => x.eye.cross && x.face) || !way.some((x) => x.into === hb.id) || !trip.some((x) => x.eye.cross && x.face) || !trip.some((x) => x.into === hb.id)) return null;
  const was = g.before(segs, segs.indexOf(m) - 1, go);
  if (!was) return null;
  return {
    ...was, go: Math.round(segs[segs.indexOf(m) - 1].t1), atm: Math.round(m.t0 + 60), there: Math.round(q.t0), off: { t: off, street: streetLabel(streetNear(then, w.x, w.y)) },
    held: { left: Math.round(den.t1), food: { from: Math.round(own.t1), in: Math.round(again.t0), out: Math.round(again.t1) } },
  };
}

/** Tonight: he goes there with food, and once more before six. */
function tonight(city: City, k: Case): boolean {
  const L = k.lost!, H = L.host, hb = L.b, rng = new Rng(`tonight ${city.seed} ${k.n} ${H.id}`), home = city.buildings[city.units[H.home!].b];
  const sit = guestPlace(city, L.unit.id, 'взаперти'), room = (ri: number) => hb.floors[sit.f].rooms[ri].unit === L.unit.id;
  const s = standBy(hb, sit.f, hb.x + sit.x + 0.5, hb.y + sit.y + 0.5, 1.2, room), spot = spotFor(city, hb, new Rng(`grove ${city.seed} ${H.id}`)), W = findPath(city, home.door, hb.door).length / SPEED;
  const pol = city.buildings.find((b) => b.kind === 'police')!, wait = standBy(pol, 0, pol.door.x + 0.5, pol.door.y + 0.5, 4.5, () => true);
  if (!s || !spot || !W || !wait) return false;
  const own = realize(city, H).flatMap((x) => (x.k === 'stay' && x.place.k === 'in' && x.place.unit === H.home && calm(x.place) ? [x.place] : []))[0] ?? { ...guestPlace(city, H.home!, 'дома'), what: 'дома' };
  const den = (): Place => ({ k: 'in', b: hb.id, f: s.f, x: s.x, y: s.y, unit: L.unit.id, what: 'в пустой квартире' }), eat = den(), last = den(), grove: Place = { k: 'out', x: spot.x + 0.5, y: spot.y + 0.5, what: 'в роще' };
  const from = k.call + rng.int(100, 140) * 60, out = from + W + 90 + 10 * 60, off = DEADLINE + 900 + (findPath(city, hb.door, spot).length / SPEED) + 7 * 60;
  H.stays = [{ place: own, until: from }, { place: eat, until: out }, { place: { ...own }, until: DEADLINE - 1500 - W }, { place: last, until: DEADLINE + 900 }, { place: grove, until: off }, { place: { ...own }, until: Infinity }];
  H.segs = null;
  const all = realize(city, H), st = all.filter((x) => x.k === 'stay'), at = (p: Place) => st.find((x) => x.place === p)!, lie = layMoved(city, new Rng(`lie ${city.seed} ${H.id}`), hb, all, grove);
  if (!lie || at(last).t0 > DEADLINE - 300) return false;
  const end = st[st.length - 1].t0, tk = DEADLINE + 120;
  L.held = {
    ...L.held!, visit: { from: Math.round(st[0].t1), in: Math.round(at(eat).t0), out: Math.round(at(eat).t1) }, seat: { k: 'in', b: pol.id, f: wait.f, x: wait.x, y: wait.y, unit: -1, what: 'в Отделе, под охраной' },
    late: { tk, went: tk, in: tk, from: tk, back: tk, home: Math.round(end), lie: { ...lie, sled: { got: Math.round(at(last).t0), there: Math.round(at(last).t0) } }, stain: { b: hb.id, f: s.f, x: hb.x + s.x + 0.5, y: hb.y + s.y + 0.5 }, sled: true },
  };
  return true;
}

/** With food for the one he keeps: on the recordings of that evening, and tonight in the street. */
export const feeds = (k: Pick<Case, 'lost'>, p: Person, t: number) => { const L = k.lost, f = L?.held?.food; return !!f && p.id === L!.host.id && t >= f.from - 1 && t < f.in; };
export const feedsNow = (k: Pick<Case, 'lost'>, p: Person, t: number) => { const L = k.lost, f = L?.held?.visit; return !!f && p === L!.host && t >= f.from - 1 && t < f.in; };
/** The two of them on their way there. */
export const pairOf = (k: Pick<Case, 'lost' | 'victim'>, p: Person, t: number) => { const L = k.lost; return !!L?.held && (p.id === k.victim.id || p.id === L.host.id) && t >= L.go - 1 && t <= L.there + 1; };

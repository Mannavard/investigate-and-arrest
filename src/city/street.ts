/**
 * A shooting out in the street: a man of one gang is shot in front of the place his own gather at, by one of a gang
 * they are at war with. Nobody who stood there says a word; the case is solved by what lies on the pavement: where the
 * cases fell he stood, where the tracks go he ran, the pistol has a history, and one of the cases kept a piece of a
 * finger. That piece fits three of them; a camera, a sample or the pistol itself says which.
 *
 * The evening is as true as in a flat (case.ts): he leaves home, stands there for as long as it takes, and goes home,
 * and the cameras see it. Part of the pavement is taped off, and whoever goes by goes round (`City.cordon`, move.ts).
 *
 * Draft wording.
 */
import { byBody, lieOf } from './moved';
import type { Rng } from '../core/rng';
import { during, homeAt, motiveSays, shoeSize, type Case, type Clue, type ClueKind, type Suspect, type Tag } from './case';
import { placeIn } from './speech';
import { handsBy, nearOf, placed, type Deal } from './deck';
import type { Cast, Frame } from './frames';
import { GD, MW, SPEED, T, T0, type Building, type City, type Person, type Place, type Pt, type Stay } from './gen';
import { WEAPON } from './hand';
import { findPath, locate, realize, stayAt } from './move';
import { onPhone, rang, type Order } from './order';
import { secretsOf } from './secret';
import { armed } from './danger';
import { eyes, onTape } from './tape/passes';
import { he, hhmm, way } from './words';

export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Street {
  /** The taped piece of the pavement; the side of it by the door. */
  box: Box; door: number;
  /** Where the cases fell, the middle one first; where he ran, till the tracks are lost. */
  shots: Pt[]; track: Pt[];
  /** The window the shot that missed went into: on the wall, by the pavement. */
  glass: Pt;
  /** Whose gang the pistol goes about in, and whose man is dead. */
  gang: number; of: number;
  /** Those who were there and saw it: they saw nothing. */
  hush: number[];
  /** The chief's call before he left home (order.ts). None: there is no chief, or he slept. */
  order?: Order | null;
}

/** Whoever stands about in front of a gang's place. */
const COMPANY = 'с компанией у входа';
const company = (pl: Place | null | undefined) => !!pl && pl.k === 'out' && pl.what.startsWith(COMPANY);

/** Is this spot of the town (`b` −1: out in the street) where it happened, or where the body was found? */
export function atSceneOf(k: Case, at: { b: number; f: number; x: number; y: number }): boolean {
  const lies = lieOf(k);
  if (lies && byBody(lies, at)) return true;
  if (!k.street) return at.b === k.b.id && at.f === k.unit.floor;
  const { box } = k.street;
  return at.b < 0 && at.x > box.x0 - 1.5 && at.x < box.x1 + 1.5 && at.y > box.y0 - 1.5 && at.y < box.y1 + 1.5;
}

// ---- whom ----

/** Those standing in front of their gang's place tonight, each with a few armed men of the gang they are at war with. */
export function* shooters(city: City, rng: Rng, n: number): Iterable<Cast> {
  const P = city.people, out: { V: Person; K: Person; w: number }[] = [];
  const alive = (id: number) => { const p = P[id]; return p && p.resident && !p.gone && p.home !== null && p.age >= 18 ? p : null; };
  for (const G of city.gangs) for (const id of G.members) {
    const V = alive(id);
    if (!V || id === G.boss || !V.stays.some((s) => company(s.place))) continue;
    for (const R of city.gangs) if (R !== G) for (const q of R.members) {
      const K = alive(q);
      if (!K || q === R.boss || K.age < 20 || !armed(city, K, n) || city.units[K.home!].b === G.turf) continue;
      if (R.members.filter((x) => x !== q && x !== R.boss && alive(x)).length < 2) continue;
      const feud = city.feud[[G.id, R.id].sort((a, b) => a - b).join('-')] ?? 0.3;
      out.push({ V, K, w: (0.3 + feud) * (0.3 + K.traits.nerve) * (0.6 + 0.8 * rng.next()) });
    }
  }
  for (const { V, K } of out.sort((a, b) => b.w - a.w).slice(0, 40)) yield { V, K, m: 'gang' };
}

// ---- where ----

interface Lay { box: Box; door: number; body: Pt; gun: Pt; shots: Pt[]; glass: Pt; aside: (i: number) => Pt; cop: Pt; free: (dx: number, dy: number) => boolean }
/** The pavement in front of a house, to one side of its door (`dir`): room for it all, or null. */
export function layOut(city: City, b: Building, dir: 1 | -1): Lay | null {
  const S = b.front === 'S', X = b.door.x + 0.5, at = (u: number, v: number): Pt => ({ x: X + u * dir, y: S ? b.door.y + 1 + v : b.door.y - v });
  const walk = (p: Pt) => city.ground[Math.floor(p.y) * MW + Math.floor(p.x)] === GD.WALK;
  let deep = 0;
  while (deep < 5 && walk(at(0, deep + 0.5))) deep++;
  if (deep < 2) return null;
  const things = [...city.trees, ...city.lamps, ...city.decor.filter((d) => d.kind !== 'manhole' && d.kind !== 'drain'), ...city.benches].map((t) => ({ x: t.x / T, y: t.y / T }));
  const clear = (p: Pt, r: number) => walk(p) && !things.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < r);
  const pick = (us: number[], vs: number[], ok: (p: Pt) => boolean) => { for (const u of us) for (const v of vs) { const p = at(u, v); if (ok(p)) return { u, v, p }; } return null; };
  const vs = [deep - 1.3, deep - 0.8, deep / 2].filter((v) => v >= 0.7);
  const body = pick([3.6, 4.1, 4.6, 3.2], vs, (p) => clear(p, 1) && walk({ x: p.x - 1, y: p.y }) && walk({ x: p.x + 1, y: p.y }));
  if (!body) return null;
  const gun = pick([9, 8.5, 8, 9.5, 7.6], [deep - 0.7, deep - 1.1, 0.8], (p) => clear(p, 0.8) && clear({ x: p.x + dir, y: p.y }, 0.7));
  if (!gun) return null;
  const end = gun.u + 2.4;
  for (let u = 1.9; u <= end; u += 0.5) for (let v = 0.5; v < deep; v++) if (!walk(at(u, v))) return null;
  const a = at(1.9, 0.05), c = at(end, deep - 0.12);
  const box = { x0: Math.min(a.x, c.x), y0: Math.min(a.y, c.y), x1: Math.max(a.x, c.x), y1: Math.max(a.y, c.y) };
  const inn = (du: number, dv: number) => at(gun.u + du, Math.max(0.3, Math.min(deep - 0.3, gun.v + dv)));
  return {
    box, door: a.x, body: body.p, gun: gun.p, shots: [gun.p, inn(-0.6, -0.55), inn(0.5, 0.45)], glass: at(5.6, 0.35),
    // His own, past the door: there is a door to go in and out at, and it is theirs.
    aside: (i) => at(-1.5 - (i % 3) * 0.95 - (i > 2 ? 0.4 : 0), 0.6 + (i % 2) * 0.55 + (i > 2 ? 0.5 : 0)), cop: at(2.5, 0.75),
    free: (dx, dy) => walk({ x: body.p.x + dx, y: body.p.y + dy }),
  };
}

// ---- the night of it ----

const r5 = (t: number) => hhmm(Math.round(t / 300) * 300);
const HEARD = [
  (t: string, from: string) => `Около ${t} ${from} — три хлопка подряд, потом звон стекла. Это были выстрелы, я такое уже слышала.`,
  (t: string, from: string) => `Около ${t} ${from} — выстрелы. Три, один за другим. К окну не подходят, когда стреляют, это тут все знают.`,
  (t: string, from: string) => `Около ${t} ${from} — три выстрела. Потом кто-то закричал, и стало тихо. Я сразу лёг на пол.`,
];

export function buildStreet(city: City, rng: Rng, V: Person, K: Person, F: Frame, d: Deal): Case | null {
  const b = city.buildings[city.gangs.find((g) => g.id === V.gang)!.turf];
  // He comes at them from the side he lives on, so that he neither passes them nor runs back through them; from the other, if that will not do.
  const kd = city.buildings[city.units[K.home!].b].door, far = (p: Pt) => findPath(city, kd, { x: Math.floor(p.x), y: Math.floor(p.y) }).length;
  for (const { lay, n } of ([1, -1] as const).map((dir) => layOut(city, b, dir)).filter((x) => !!x).map((lay) => ({ lay, n: far(lay.gun) })).sort((x, y) => x.n - y.n)) {
    const made = nightOf(city, rng, V, K, F, d, lay, n / SPEED);
    if (made) return made;
  }
  return null;
}
function nightOf(city: City, rng: Rng, V: Person, K: Person, F: Frame, d: Deal, lay: Lay, W: number): Case | null {
  const P = city.people, n = d.n, G = city.gangs.find((g) => g.id === V.gang)!, R = city.gangs.find((g) => g.id === K.gang)!, b = city.buildings[G.turf];
  const hand = handsBy(city, K, 'gang', F, d).find((h) => h.way === 'gun');
  if (!hand) return null;
  Object.assign(hand, { guest: 'print', print: true, phoneGone: false, torn: null, nails: false, fibres: false });
  const was = new Map<Person, Stay[]>(), claim = K.stays;
  const move = (p: Person, stays: Stay[]) => { if (!was.has(p)) was.set(p, p.stays); p.stays = stays; p.segs = null; };
  const undo = () => { for (const [p, stays] of was) { p.stays = stays; p.segs = null; } was.clear(); return null; };

  const mates = G.members.map((id) => P[id]).filter((p) => p !== V && p.resident && !p.gone);

  const at: Place = { k: 'out', x: lay.gun.x, y: lay.gun.y, what: 'стоит на улице' };
  let made: { tk: number; dep: number; arr: number; leave: number; back: number; there: Person[]; ran: Int32Array } | null = null;
  for (const dep of rng.shuffle(Array.from({ length: 22 }, (_, i) => 21 * 3600 + i * 600))) {
    // Every hour is tried on the evening he had, not on what the last try made of it.
    if (K.stays !== claim) move(K, claim);
    if (!during(dep - 300, dep + 2 * W + 900, (t) => homeAt(city, K, t, t <= dep)) || !company(stayAt(city, V, dep + W + 60))) continue;
    const segs0 = realize(city, K).filter((s) => s.k === 'stay'), j = segs0.findIndex((s) => s.t0 <= dep && dep < s.t1), st = claim[j];
    if (!st) continue;
    // He fires as soon as he is there, and is gone.
    const plan = (leave: number) => move(K, [...claim.slice(0, j), { place: st.place, until: dep }, { place: at, until: leave }, { place: st.place, until: st.until }, ...claim.slice(j + 1)]);
    plan(dep + W + 60);
    const here = realize(city, K).find((s) => s.k === 'stay' && s.place === at);
    if (!here) continue;
    const arr = here.t0, tk = arr + rng.int(18, 26);
    plan(tk + 6);
    const segs = realize(city, K), i = segs.findIndex((s) => s.k === 'stay' && s.place === at), run = segs[i + 1], home = segs.slice(i + 1).find((s) => s.k === 'stay');
    const there = mates.filter((p) => company(stayAt(city, p, tk)));
    if (company(stayAt(city, V, tk)) && there.length && run?.k === 'walk' && home) { made = { tk, dep, arr, leave: segs[i].t1, back: home.t0, there, ran: run.path }; break; }
  }
  if (!made) return undo();
  const { tk, dep, arr, leave, back, there } = made;

  // Tracks in the snow till he is off the pavement, or they are lost among the others'.
  const track: Pt[] = [lay.gun];
  for (const c of made.ran.slice(1)) {
    const x = c % MW, y = Math.floor(c / MW);
    track.push({ x: x + 0.5, y: y + 0.5 });
    if (city.ground[c] !== GD.WALK || track.length > 13) break;
  }
  if (track.length < 4 || track.some((p) => Math.hypot(p.x - lay.body.x, p.y - lay.body.y) < 2)) return undo();

  // He falls where he stood, a step or two on.
  const vj = realize(city, V).filter((s) => s.k === 'stay').findIndex((s) => s.t0 <= tk && tk < s.t1);
  if (vj < 0) return undo();
  const side = lay.gun.x > lay.body.x ? 'W' as const : 'E' as const, pose = rng.pick(['sprawl', 'face', 'back'] as const);
  move(V, [...V.stays.slice(0, vj), { place: V.stays[vj].place, until: tk }, { place: { k: 'out', x: lay.body.x, y: lay.body.y, what: 'мёртв', pose: 'lie' }, until: Infinity }]);

  // Awake at home with a window near enough: they heard it, and saw nothing.
  const heard = new Map<number, string>(), gangs = new Set(city.gangs.flatMap((g) => g.members));
  const near = P.filter((q) => q.resident && !q.gone && q.home !== null && q.age >= 16 && !gangs.has(q.id)).map((q) => { const h = city.buildings[city.units[q.home!].b]; return { q, h, d: Math.hypot(h.door.x - b.door.x, h.door.y - b.door.y) }; })
    .filter(({ q, d }) => d < 60 && homeAt(city, q, tk)).sort((x, y) => x.d - y.d).slice(0, 8);
  for (const { q, h } of near) heard.set(q.id, HEARD[q.id % 3](r5(tk), h === b ? 'снизу, у самого входа' : 'с улицы').replace('слышала', he(q, 'слышал', 'слышала')).replace('лёг', he(q, 'лёг', 'легла')));
  if (!near.length) return undo();
  const caller = near[0].q, call = tk + rng.int(2, 5) * 60;

  if (!placed(false, nearOf(city, { killer: K, b, tk, dep, call, saw: new Map(), glimpse: new Map() }), true)) return undo();

  // Three of the same gang whom that piece of a finger fits: he, and two whom no camera has seen by the place.
  const net = eyes(city, b.id), by = (p: Person) => onTape(city, net, p, tk - 2700, tk + 2700).some((x) => Math.hypot(x.eye.x - b.door.x, x.eye.y - b.door.y) < 45);
  const faces = [V, K].map((p) => p.genome.face), two: Person[] = [];
  for (const id of [...rng.shuffle(R.members.filter((x) => x !== R.boss)), R.boss]) {
    const q = P[id];
    if (two.length > 1) break;
    if (!q || q === K || !q.resident || q.gone || q.home === null || q.age < 18 || faces.includes(q.genome.face) || by(q)) continue;
    two.push(q); faces.push(q.genome.face);
  }
  if (two.length < 2) return undo();
  const suspects: Suspect[] = [K, ...two].map((p) => ({ p, motive: 'gang', killer: p === K, seen: [], says: motiveSays('gang', p, V) }));

  const secrets = secretsOf({ city, n, V, K, b, u: city.units[V.home!], tk, leave, call, caller, heard, saw: new Map(), suspects, hand, stranger: false, spot: { x: 0, y: 0 }, first: false, want: d.level.secrets, street: true });
  if (two.some(by)) return undo();

  // Whoever saw it: those he stood with, and those going by.
  const hush = P.filter((q) => {
    if (q === V || q === K || q.appears > tk || !(q.resident || (q.job?.b ?? null) !== null)) return false;
    const w = locate(city, q, tk);
    return there.includes(q) || (w.b < 0 && Math.min(Math.hypot(w.x - lay.gun.x, w.y - lay.gun.y), Math.hypot(w.x - lay.body.x, w.y - lay.body.y)) < 9);
  }).map((q) => q.id);

  // The company moves over behind the tape, and stays to look: nobody goes home from such a thing.
  let spot = 0;
  for (const p of mates) {
    const stays = p.stays, segs = realize(city, p).filter((s) => s.k === 'stay');
    if (!segs.some((s) => company(s.place) && s.t1 > tk)) continue;
    const own = lay.aside(spot++), out: Stay[] = [];
    stays.forEach((s, i) => {
      if (!company(s.place) || segs[i].t1 <= tk) { out.push(s); return; }
      if (segs[i].t0 < tk) out.push({ place: s.place, until: tk + 20 + spot * 4 });
      const last = !company(stays[i + 1]?.place), later = call + 3600;
      out.push({ place: { ...s.place, ...own }, until: last && (stays[i + 1]?.until ?? 0) > later + 1800 ? Math.max(s.until, later) : s.until });
    });
    move(p, out);
  }
  // From when the first patrol is there people go round.
  city.cordon = { box: lay.box, from: call + 480 };
  const cut = (p: Person) => realize(city, p).some((s) => s.k === 'walk' && s.t1 > city.cordon!.from && s.path.some((c, i) => s.at[i] > city.cordon!.from && within(lay.box, c)));
  for (const p of P) if (cut(p)) p.segs = null;

  // His chief rang him before he went. Last of all: it moves nobody, and nothing here is counted by it.
  const order = rang(city, n, K, dep);
  if (order) for (const p of [K, P[order.boss]]) move(p, onPhone(city, p, order.at));

  const clue = (kind: ClueKind, pos: Pt, name: string, takeable = false): Clue => ({ kind, b: -1, f: 0, x: pos.x, y: pos.y, name, seen: false, taken: false, takeable, sent: false });
  const step = track[Math.min(2, track.length - 2)], names = suspects.map((s) => s.p).sort((a, c) => a.id - c.id);
  const clues: Clue[] = [
    clue('patrol', lay.cop, 'Патрульный'), clue('body', lay.body, V.name), clue('casing', lay.shots[0], 'гильзы', true), clue('print', step, 'Следы на снегу', true), clue('glass', lay.glass, 'Разбитая витрина'),
  ];
  const lab = (kind: ClueKind, text: string) => { clues.find((c) => c.kind === kind)!.lab = { text, tags: [] }; };
  lab('casing', `Три гильзы девятого калибра, все из одного пистолета. База помнит этот боёк: в прошлом году из него стреляли в воздух, и пистолет так и ходит по рукам в банде ${R.name}. На одной гильзе часть отпечатка пальца. Для суда мало, но среди них такой узор у троих: ${names.map((p) => p.name).join(', ')}. Нужен полный отпечаток или сам пистолет.`);
  // Whether a man's or a woman's is not said: of three names it would leave one.
  lab('print', `Следы на снегу: ботинок, размер ${shoeSize(K)}, протектор «ёлочкой», стёрт с внешней стороны пятки. Бежали: носок вдавлен глубже пятки. Для сравнения нужна обувь.`);

  const spanA = rng.int(10, 45) * 60;
  const win: [number, number] = [Math.floor((tk - spanA) / 300) * 300, Math.min(Math.ceil((tk - spanA + 3600) / 300) * 300, Math.max(Math.floor(call / 300) * 300, Math.ceil(tk / 300) * 300))];
  const rough: [number, number] = [Math.min(win[0], Math.max(T0, Math.floor((win[0] - 3600) / 1800) * 1800)), Math.ceil(call / 900) * 900];
  return {
    n, victim: V, killer: K, suspects, unit: city.units[V.home!], b, address: b.address, house: false, stranger: false, frame: F.id,
    tk, dep, arr, leave, back, rough, win, surfaces: [{ kind: 'snow', x: lay.body.x + (side === 'W' ? 1.1 : -1.1), y: lay.body.y + 0.45 }], call, caller, heard, saw: new Map(), glimpse: new Map(), gossip: new Map(), claim, clues,
    weapon: WEAPON.pistol.name, cause: WEAPON.pistol.cause, hand, body: { ...lay.body, side, pose }, papers: [],
    phone: [{ text: 'Вчера, номер скрыт: «Скажи своим: ещё раз сунетесь — и всё».', tags: [] }], secrets,
    street: { box: lay.box, door: lay.door, shots: lay.shots, track, glass: lay.glass, gang: R.id, of: G.id, hush, order },
  };
}

/** Is this tile (its number on the town's ground) taped off? */
export const within = (o: Box, c: number) => { const x = c % MW + 0.5, y = Math.floor(c / MW) + 0.5; return x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1; };

// ---- what is seen there, in words ----

/** Where the tracks go, from where he stood. */
export function trackWay(city: City, s: Street): string {
  const a = s.track[0], c = s.track[s.track.length - 1], off = city.ground[Math.floor(c.y) * MW + Math.floor(c.x)] !== GD.WALK;
  return `Следы ведут ${way(c.x - a.x, c.y - a.y)}${off ? ' и обрываются у проезжей части' : ', дальше их затоптали'}.`;
}
/** The base's own line on the two gangs: it is the reason of every one of the three. */
export function feudOf(city: City, k: Case): { text: string; tags: Tag[]; who: Person[] } {
  const s = k.street!, name = (id: number) => city.gangs.find((g) => g.id === id)!.name, who = k.suspects.map((x) => x.p);
  return { text: `Вражда банд: ${name(s.gang)} и ${name(s.of)}. Драки, порезанные куртки, больница. ${k.victim.name} на учёте как ${he(k.victim, 'свой', 'своя')} в банде ${name(s.of)}. Повод общий, на всю банду.`, tags: who.map((p) => ({ cat: 'motive', about: p.id })), who };
}
/** The piece of a finger on the case, a whole one laid beside it. */
export const fingerSays = (k: Case, p: Person) => p === k.killer
  ? `Отпечаток на гильзе с места ${he(p, 'его', 'её')}: совпали девять точек из девяти. ${he(p, 'Он заряжал', 'Она заряжала')} этот пистолет.`
  : `Отпечаток на гильзе с места не ${he(p, 'его', 'её')}: узор похож, точки расходятся.`;
/** Where it was, in a talk: «у входа в кафе «Утро», Мельничная, 69». With the address: a town has more than one of a name. */
export const placeOfIt = (k: Case) => `у входа ${placeIn(k.b.name, 'to')}, ${k.address}`;
/** Those who stood there, asked what they saw. */
const SAW = ['Ничего не видел.', 'Я стоял спиной.', 'Какие выстрелы? Я думал, петарды.', 'В телефон смотрел. Поднял голову, а он уже лежит.', 'Темно было.'];
const SAW_F = ['Ничего не видела.', 'Я стояла спиной.', 'Какие выстрелы? Я думала, петарды.', 'В телефон смотрела. Подняла голову, а он уже лежит.', 'Темно было.'];
export const hushed = (k: Case, p: Person): string | null => (k.street?.hush.includes(p.id) ? (p.sex === 'f' ? SAW_F : SAW)[(p.id + k.n) % SAW.length].replace('а он уже лежит', he(k.victim, 'а он уже лежит', 'а она уже лежит')) : null);

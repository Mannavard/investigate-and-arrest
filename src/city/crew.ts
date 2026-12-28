/**
 * What the technicians do, minute by minute, from when their van has pulled up: at the scene (photographs, prints,
 * the evidence into bags, the body last, out on a stretcher), at a place where something waits to be picked up, and
 * back at the station (the evidence to the laboratory, the body to the examination table).
 *
 * Worked out whole and at once from the case, the kerb and the hour: the same again when a save is opened.
 */
import { lieOf } from './moved';
import type { Case, ClueKind } from './case';
import { FT, GD, MW, SPEED, type Building, type City, type Person, type Place, type Pt, type Seg } from './gen';
import { byTheBody } from './meeting';
import { findPath, indoorPath, iwalk, locate, walkInto, walkOut, walkTo } from './move';

/** `mark`: a numbered card put down; `bag`: into a bag; `pack`: the body into its own. */
export type Act = 'photo' | 'dust' | 'mark' | 'bag' | 'pack' | 'hand';
export interface Job { t0: number; t1: number; act: Act; /** What at, in the town's tiles. */ x: number; y: number }
/** What changes in the case, and when. `found`: a thing the detective has not looked at. */
export type Deed = { t: number } & ({ do: 'found' | 'bag'; kind: ClueKind } | { do: 'wrap' | 'lift' | 'pick' | 'table' | 'doctor' | 'lab' | 'flat' } | { do: 'spotted' | 'packed'; /** Which of the case's clues. */ c: number });
export interface Hand { /** One of three: the camera, the brush, the case of bags. */ n: number; p: Person; jobs: Job[]; t0: number; t1: number }
export interface Show { hands: Hand[]; deeds: Deed[]; /** The stretcher, carried by the first two. */ carry: [number, number] | null; end: number }

/** Someone with nothing but a way to go. */
const nobody = (n: number) => ({ id: -10 - n, ox: 0, oy: 0, segs: [], stays: [] }) as unknown as Person;
/** Out of the van one after another, game s apart. */
const APART = 3;
/** How far the second man on the stretcher is behind, tiles. */
const LAG = 1.7;
/** Game seconds of work: a picture taken from one side, prints lifted off one thing, one thing put in a bag … */
const TAKES: Record<Act, number> = { photo: 48, dust: 85, mark: 20, bag: 90, pack: 200, hand: 40 };

/** No way within a home is longer, game s. */
const WALK = 45;

class Walker implements Hand {
  readonly p: Person;
  readonly jobs: Job[] = [];
  t1 = Infinity;
  /** Where he is by the end of what is written, and since when. */
  private at: { f: number; x: number; y: number } | null = null;
  /** `at`: in the house already, standing there; `b` null: his work is out in the street, his places are the town's own tiles. */
  constructor(private city: City, private b: Building | null, readonly n: number, private from: Pt, readonly t0: number, at: { f: number; x: number; y: number } | null = null) {
    this.p = nobody(n); this.t = t0;
    if (at) { this.at = at; this.p.segs!.push({ k: 'stay', place: this.place(at), t0, t1: Infinity }); }
  }
  t: number;

  private place(s: { f: number; x: number; y: number }): Place { return !this.b ? { k: 'out', x: s.x + 0.5, y: s.y + 0.5, what: 'работает' } : { k: 'in', b: this.b.id, f: s.f, x: s.x, y: s.y, unit: -1, what: 'работает' }; }
  /** Stands where he is till t. */
  wait(t: number) { this.t = Math.max(this.t, t); }
  /** How long the way is, game s. */
  far(s: { f: number; x: number; y: number }) { const ip = this.at && (this.b ? indoorPath(this.b, this.at, s) : findPath(this.city, this.at, s)); return ip ? (ip.length - 1) / SPEED : 0; }
  go(s: { f: number; x: number; y: number }) {
    const segs = this.p.segs!, { b } = this;
    if (!b) {
      const from = this.at ?? this.from;
      if (this.at && from.x === s.x && from.y === s.y) return;
      this.cut();
      if (from.x !== s.x || from.y !== s.y) { const w = walkTo(this.city, from, s, this.t); segs.push(w); this.t = w.t1; }
      segs.push({ k: 'stay', place: this.place(s), t0: this.t, t1: Infinity });
      this.at = s;
      return;
    }
    if (!this.at) { const w = walkInto(this.city, this.from, this.t, this.place(s) as Place & { k: 'in' }); segs.push(...w.segs); this.t = w.t; this.at = s; return; }
    if (this.at.f === s.f && this.at.x === s.x && this.at.y === s.y) return;
    const ip = indoorPath(b, this.at, s);
    this.cut();
    if (ip && ip.length > 1) { const w = iwalk(b, ip, this.t); segs.push(w); this.t = w.t1; }
    segs.push({ k: 'stay', place: this.place(s), t0: this.t, t1: Infinity });
    this.at = s;
  }
  private cut() { const l = this.p.segs![this.p.segs!.length - 1]; if (l && l.t1 > this.t) l.t1 = this.t; }
  do(act: Act, x: number, y: number, dur = TAKES[act]) { this.jobs.push({ t0: this.t, t1: this.t + dur, act, x, y }); this.t += dur; }
  /** Out to the van and in. */
  leave() {
    if (!this.at) { this.t1 = this.t; return; }
    const w = walkOut(this.city, this.p, this.t, this.from);
    this.cut();
    this.p.segs!.push(...w.segs);
    this.t = this.t1 = w.t;
  }
}

/** A free tile to stand on (the building's own), about `off` from a point (the town's tiles), away from `avoid`, one can get to. */
export function standBy(b: Building, f: number, x: number, y: number, off: number, room: (ri: number) => boolean, avoid: Pt[] = [], ok: (x: number, y: number) => boolean = () => true): { f: number; x: number; y: number } | null {
  const fl = b.floors[f], out: { d: number; x: number; y: number }[] = [];
  const here = fl.room[Math.floor(y - b.y) * b.w + Math.floor(x - b.x)];
  for (let ty = 0; ty < b.h; ty++) for (let tx = 0; tx < b.w; tx++) {
    const i = ty * b.w + tx, ri = fl.room[i];
    if (fl.t[i] !== FT.FLOOR || fl.solid[i] || ri < 0 || !room(ri)) continue;
    const X = b.x + tx + 0.5, Y = b.y + ty + 0.5, d = Math.hypot(X - x, Y - y);
    if (d < 0.6) continue;
    out.push({ d: Math.abs(d - off) + (ri === here ? 0 : 3) + (avoid.some((a) => Math.hypot(a.x - X, a.y - Y) < 0.9) ? 8 : 0), x: tx, y: ty });
  }
  out.sort((p, q) => p.d - q.d);
  for (const s of out.filter((q) => ok(q.x, q.y)).slice(0, 12)) if (indoorPath(b, 'door', { f, x: s.x, y: s.y })) return { f, x: s.x, y: s.y };
  return null;
}

/** The same out on the pavement: the town's own tile. */
function standOut(city: City, x: number, y: number, off: number, avoid: Pt[], ok: (x: number, y: number) => boolean): { f: number; x: number; y: number } | null {
  let best: { f: number; x: number; y: number } | null = null, least = Infinity;
  for (let ty = Math.floor(y) - 3; ty <= y + 3; ty++) for (let tx = Math.floor(x) - 3; tx <= x + 3; tx++) {
    const X = tx + 0.5, Y = ty + 0.5, d = Math.hypot(X - x, Y - y), w = Math.abs(d - off) + (avoid.some((a) => Math.hypot(a.x - X, a.y - Y) < 0.9) ? 8 : 0);
    if (d >= 0.6 && w < least && (city.ground[ty * MW + tx] === GD.WALK || city.ground[ty * MW + tx] === GD.GRASS) && ok(tx, ty)) { least = w; best = { f: 0, x: tx, y: ty }; }
  }
  return best;
}

/** Who stands where and when: two never on one tile. `b` null: in the street. */
function keeper(b: Building | null, mine: (ri: number, f: number) => boolean, others: Pt[] = [], city: City | null = null) {
  const held: { n: number; f: number; x: number; y: number; t0: number; t1: number }[] = [];
  return (w: Walker, f: number, x: number, y: number, off: number, t1: number) => {
    const free = (tx: number, ty: number) => !held.some((q) => q.n !== w.n && q.f === f && q.x === tx && q.y === ty && q.t0 < t1 && q.t1 > w.t);
    const s = (b ? standBy(b, f, x, y, off, (ri) => mine(ri, f), others, free) : standOut(city!, x, y, off, others, free)) ?? { f, x: Math.floor(x - (b?.x ?? 0)), y: Math.floor(y - (b?.y ?? 0)) };
    held.push({ n: w.n, f, x: s.x, y: s.y, t0: w.t, t1 });
    return s;
  };
}

/** `kinds`: what there is to take, in the order it is numbered; `missed`: those of it the detective has not looked at. */
export interface SceneJob { kinds: ClueKind[]; missed: ClueKind[] }

/** `flat`: the body was found elsewhere, and this is where she was killed (moved.ts); without it, where she lay. */
export function atScene(city: City, k: Case, from: Pt, t0: number, o: SceneJob, flat = false): Show {
  const out = k.street ?? (flat ? undefined : lieOf(k)), b = out ? null : k.b, f = out ? 0 : k.unit.floor, mine = (ri: number) => k.b.floors[f].rooms[ri].unit === k.unit.id;
  const clue = (kind: ClueKind) => k.clues.find((c) => c.kind === kind)!;
  const body = clue(flat ? 'blood' : 'body'), others = out ? [{ x: body.x, y: body.y }, { x: body.x - 1, y: body.y }, { x: body.x + 1, y: body.y }, clue('patrol')] : [byTheBody(k)].filter((s) => s !== null);
  const hands = [0, 1, 2].map((n) => new Walker(city, b, n, from, t0 + n * APART));
  const [cam, brush, pack] = hands, deeds: Deed[] = [], places = keeper(b, mine, others, city);
  const by = (w: Walker, x: number, y: number, off: number, t1: number) => places(w, f, x, y, off, t1);
  const work = (w: Walker, act: Act, x: number, y: number, off = 1) => { w.go(by(w, x, y, off, w.t + TAKES[act] + WALK)); w.do(act, x, y); };

  // Out in the street: no door to it, the broken window in its place; in a park, the runners' tracks.
  const door = clue(k.street ? 'glass' : k.lost ? 'patrol' : out ? 'sled' : 'door');

  // What the detective passed by: found, and a card put down by it.
  for (const kind of o.missed) { const c = clue(kind); work(pack, 'mark', c.x, c.y); deeds.push({ t: pack.t, do: 'found', kind }); }

  // Nothing there but the body: he measures how it lies. Each of them has something to do, or he would be nowhere.
  if (!o.kinds.length && !o.missed.length) for (const s of [body, door, body]) work(pack, 'mark', s.x, s.y);

  // Everything photographed as it lies, then once more round the room.
  const things = o.kinds.map(clue);
  const views = [body, ...things, door], shot = new Map<ClueKind, number>();
  for (const c of views) { work(cam, 'photo', c.x, c.y, c === body ? 1.6 : 1.2); shot.set(c.kind, cam.t); }
  for (const c of [door, body]) work(cam, 'photo', c.x, c.y, c === body ? 1.6 : 1.2);

  // Prints: the door, and what stands nearest to the body.
  const near = k.surfaces.filter((s) => s.kind !== 'floor').sort((p, q) => Math.hypot(p.x - body.x, p.y - body.y) - Math.hypot(q.x - body.x, q.y - body.y)).slice(0, 4);
  // In the snow: the tracks, one after another, poured with plaster. Who lay under it for two days is swept clear first.
  for (const s of k.street ? k.street.track.slice(1, 5) : k.lost ? [body, ...others.slice(1, 3), body] : out ? out.track.slice(-6, -2) : [door, ...near]) work(brush, 'dust', s.x, s.y);

  // Into bags, each only once it has been photographed.
  for (const kind of o.kinds) {
    const c = clue(kind);
    pack.go(by(pack, c.x, c.y, 1, Math.max(pack.t + WALK, shot.get(kind)!) + TAKES.bag));
    pack.wait(shot.get(kind)!);
    pack.do('bag', c.x, c.y);
    deeds.push({ t: pack.t - 15, do: 'bag', kind });
  }

  // No body here any more: they pack up and go.
  if (flat) {
    const t = Math.max(cam.t, brush.t, pack.t);
    deeds.push({ t, do: 'flat' });
    for (const w of hands) w.leave();
    return done(hands, deeds, null);
  }

  // The body last, all together.
  for (const w of [cam, brush]) w.go(by(w, body.x, body.y, 1.2, Infinity));
  const t = Math.max(cam.t, brush.t, pack.t);
  for (const w of [cam, brush]) { w.wait(t); w.do('pack', body.x, body.y); }
  deeds.push({ t: t + TAKES.pack * 0.55, do: 'wrap' });
  const carry = stretcher(cam, brush);
  deeds.push({ t: carry[0], do: 'lift' });
  pack.wait(carry[0] + 6);
  pack.leave();
  return done(hands, deeds, carry);
}

/** The second goes to where the first stands and after him, a step behind. Returns from when till when they carry. */
function stretcher(a: Walker, b: Walker): [number, number] {
  const at = locateSpot(a), lag = LAG / SPEED, go = Math.max(a.t, b.t + b.far(at) - lag);
  a.wait(go);
  b.wait(go + lag - b.far(at));
  b.go(at);
  a.leave(); b.leave();
  return [go, a.t];
}
const locateSpot = (w: Walker) => { const s = w.p.segs![w.p.segs!.length - 1], pl = (s as Seg & { k: 'stay' }).place; return pl.k === 'in' ? { f: pl.f, x: pl.x, y: pl.y } : { f: 0, x: Math.floor(pl.x), y: Math.floor(pl.y) }; };

const done = (hands: Walker[], deeds: Deed[], carry: [number, number] | null): Show => ({ hands, deeds: deeds.sort((a, b) => a.t - b.t), carry, end: Math.max(...hands.map((h) => h.t1)) });

/** What is marked in a home (`c`: which clue); `late`: what the detective has passed by. */
export interface HomeThing { c: number; f: number; x: number; y: number; late: boolean }
/** A home that has been searched: one takes the pictures, the other packs what is marked, and what is not. */
export function atHome(city: City, unit: number, from: Pt, t0: number, things: HomeThing[]): Show {
  const b = city.buildings[city.units[unit].b], by = keeper(b, (ri, f) => b.floors[f].rooms[ri].unit === unit);
  const cam = new Walker(city, b, 0, from, t0), pack = new Walker(city, b, 2, from, t0 + APART), deeds: Deed[] = [];
  // Floor by floor, and what lies together at once.
  const list = things.slice().sort((p, q) => p.f - q.f || p.x + p.y * 64 - q.x - q.y * 64);
  const shot = list.map((h) => { cam.go(by(cam, h.f, h.x, h.y, 1.2, cam.t + TAKES.photo + WALK)); cam.do('photo', h.x, h.y); return cam.t; });
  list.forEach((h, i) => {
    pack.go(by(pack, h.f, h.x, h.y, 1, Math.max(pack.t + WALK, shot[i]) + TAKES.bag));
    pack.wait(shot[i]);
    if (h.late) { pack.do('mark', h.x, h.y); deeds.push({ t: pack.t, do: 'spotted', c: h.c }); }
    pack.do('bag', h.x, h.y);
    deeds.push({ t: pack.t - 15, do: 'packed', c: h.c });
  });
  cam.leave(); pack.leave();
  return done([cam, pack], deeds, null);
}

/** Something waits at a place (a swab to be taken, clothes in bags): one man goes in for it. `b` −1: out in the street. */
export function atPlace(city: City, at: { b: number; f: number; x: number; y: number }, from: Pt, t0: number): Show {
  const B = at.b >= 0 ? city.buildings[at.b] : null;
  if (!B) return { hands: [], deeds: [{ t: t0 + 60, do: 'pick' }], carry: null, end: t0 + 70 };
  const w = new Walker(city, B, 2, from, t0);
  w.go(standBy(B, at.f, at.x, at.y, 0.8, () => true) ?? { f: at.f, x: Math.floor(at.x - B.x), y: Math.floor(at.y - B.y) });
  w.do('hand', at.x, at.y);
  const t = w.t;
  w.leave();
  return done([w], [{ t, do: 'pick' }], null);
}

/** The table bodies are laid on, on the laboratory's floor: its middle, the town's tiles. */
export function table(b: Building): { f: number; x: number; y: number } | null {
  for (let f = 0; f < b.floors.length; f++) { const p = b.floors[f].furn.find((q) => q.kind === 'examtable'); if (p) return { f, x: b.x + p.x + p.w / 2, y: b.y + p.y + p.h / 2 }; }
  return null;
}

/** A place at the laboratory's floor by a point, where nobody on duty there has his. */
function freeOf(city: City, b: Building, f: number, x: number, y: number, off: number, not: { x: number; y: number }[] = []) {
  const posts = city.people.filter((p) => p.crew).flatMap((p) => p.stays.map((s) => s.place)).filter((pl): pl is Place & { k: 'in' } => pl.k === 'in' && pl.b === b.id && pl.f === f);
  const taken = (tx: number, ty: number) => [...posts, ...not].some((p) => p.x === tx && p.y === ty);
  return standBy(b, f, x, y, off, (ri) => b.floors[f].rooms[ri].type === 'crimelab', [], (tx, ty) => !taken(tx, ty));
}
/** Where the examiner works at the station: by the table. */
export function doctorSpot(city: City, b: Building): { f: number; x: number; y: number } | null {
  const T = table(b);
  return T && freeOf(city, b, T.f, T.x, T.y, 1.5);
}
/** And the laboratory's man: by the bench, clear of her. */
export function labSpot(city: City, b: Building): { f: number; x: number; y: number } | null {
  const T = table(b), her = doctorSpot(city, b), bench = T && b.floors[T.f].furn.find((q) => q.kind === 'labbench');
  if (!T || !bench) return null;
  const near = her ? [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: her.x + dx, y: her.y + dy }))) : [];
  return freeOf(city, b, T.f, b.x + bench.x + bench.w / 2, b.y + bench.y + bench.h / 2, 1, near);
}

/** Back at the station: up to the laboratory with the bags, and the body to the table. */
export function atStation(city: City, b: Building, from: Pt, t0: number, body: boolean): Show {
  const deeds: Deed[] = [], T = table(b), bench = T && b.floors[T.f].furn.find((q) => q.kind === 'labbench');
  if (!T) return { hands: [], deeds: [...(body ? [{ t: t0 + 60, do: 'table' as const }, { t: t0 + 60, do: 'doctor' as const }] : []), { t: t0 + 60, do: 'lab' }], carry: null, end: t0 + 70 };
  const lab = (ri: number) => b.floors[T.f].rooms[ri].type === 'crimelab';
  const [bx, by] = bench ? [b.x + bench.x + bench.w / 2, b.y + bench.y + bench.h / 2] : [T.x, T.y];
  const hands: Walker[] = [], pack = new Walker(city, b, 2, from, t0 + 2 * APART + 6);
  // The two who work there stand where they are.
  const mid = (q: { x: number; y: number }) => ({ x: b.x + q.x + 0.5, y: b.y + q.y + 0.5 }), theirs = [doctorSpot(city, b), labSpot(city, b)].flatMap((s) => (s ? [mid(s)] : []));
  let carry: [number, number] | null = null;
  if (body) {
    const one = new Walker(city, b, 0, from, t0), two = new Walker(city, b, 1, from, t0 + LAG / SPEED);
    const s = standBy(b, T.f, T.x, T.y, 1.5, lab, theirs)!, s2 = standBy(b, T.f, T.x, T.y, 1.5, lab, [...theirs, mid(s)])!;
    one.go(s); two.go(s2);
    const t = Math.max(one.t, two.t);
    carry = [t0, t];
    for (const w of [one, two]) { w.wait(t); w.do('hand', T.x, T.y); }
    deeds.push({ t, do: 'table' });
    hands.push(one, two);
    deeds.push({ t, do: 'doctor' });
  }
  pack.go(standBy(b, T.f, bx, by, 1, lab, [...theirs, ...hands.map((h) => { const s = locateSpot(h); return { x: b.x + s.x + 0.5, y: b.y + s.y + 0.5 }; })])!);
  pack.do('hand', bx, by);
  deeds.push({ t: pack.t, do: 'lab' });
  hands.push(pack);
  for (const w of hands) w.leave();
  return done(hands, deeds, carry);
}

/** Where a hand is at t, and what at; null — in the van. */
export function handAt(city: City, h: Hand, t: number) {
  if (t < h.t0 || t >= h.t1) return null;
  const w = locate(city, h.p, t), job = h.jobs.find((j) => t >= j.t0 && t < j.t1) ?? null;
  return { n: h.n, x: w.x, y: w.y, b: w.b, f: w.f, dx: job ? job.x - w.x : w.dx, dy: job ? job.y - w.y : w.dy, moving: w.moving, job };
}

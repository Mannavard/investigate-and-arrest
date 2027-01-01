/**
 * The home a search was signed for is held until it is searched: a patrol car drives there at once, two go up to
 * the door, those at home are led out of it (a flat's onto the landing, a house's into its hall), the door is shut
 * and taped. One stays, the other takes the car back. Whoever of the household comes home meanwhile waits by the
 * door too; after an hour they are let go, but not in. The detective is told how it stands by the one at the door,
 * who lets him in. What is marked fetched by the technicians, and the detective out again: the tape comes off, a car fetches him, the people go home.
 *
 * Or a witness is afraid (silence.ts): then one man stands by his door till the morning, nobody is led out and nothing taped.
 *
 * One post an address, however many are named in the warrants. The search itself is the case's (caseui.ts).
 */
import type { CaseUI, Host } from './caseui';
import { unitDoor } from './case';
import type { Dialogue, Page } from './dialogue';
import { standBy } from './crew';
import type { Unit } from './game/squad';
import { T, homeAddress, type Building, type City, type Person, type Place, type Pt, type Seg } from './gen';
import { cutAt, indoorPath, iwalk, locate, shiftBy, walkInto, walkOut } from './move';
import { drawPerson } from './paint';
import { packSegs, unpackSegs, type SegSave } from './save/pack';
import { COP, beside, nobody, type Man } from './takedown';
import { cap, he, hhmm } from './words';

type G = CanvasRenderingContext2D;
/** One of the household kept out: his own evening to go back to; `came`: he came home to a taped door; `far`: sent to wait at somebody's. */
interface Out { p: Person; plan: Seg[]; since: number; came: boolean; far: boolean }
/** `drive`, `go` up to the door, `on`: there, `call`: the car is coming back for him, `leave`: down to it. */
interface Post {
  unit: number; phase: 'drive' | 'go' | 'on' | 'call' | 'leave'; car: Unit | null; men: Man[]; at: number;
  out: Out[]; /** The door shut and taped; the detective told, and let in. */ taped: boolean; told: boolean;
  /** Only to stand by the door, till this hour. */ guard?: number;
  /** Who was at home when they came, and who came to the door after: for what he reports. */ home: number[]; came: { p: number; t: number }[];
  /** At home when they came, but still speaking with the detective: led out a moment later. */ late?: number[];
}
type OutSave = Omit<Out, 'p' | 'plan'> & { p: number; plan: SegSave[] };
export type PostsSave = (Omit<Post, 'car' | 'men' | 'out'> & { car: number; men: { n: number; s: SegSave[]; t1: number | null }[]; out: OutSave[] })[];

/** From the signature to the car's leaving, game s. */
const OFF = 20;
/** They are kept by the door so long, then let go. */
export const KEPT = 3600;
/** The second man stays till they are all out, about so long. */
const HELPS = 90;

export class Posts {
  private all: Post[] = [];

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  // ---- how it stands ----

  private of(p: Person): Post | undefined { return this.all.find((q) => q.unit === p.home && !(q.guard && (q.phase === 'call' || q.phase === 'leave'))); }
  /** A man stands there for a witness; `sent`: or is on his way. */
  guards(unit: number, sent = false) { return this.all.some((q) => q.unit === unit && !!q.guard && (q.phase === 'on' || (sent && (q.phase === 'drive' || q.phase === 'go')))); }
  /** The scene itself has had its patrolman from the start. */
  private isScene(p: Person) { return p.home === this.ui.k.unit.id; }
  /** What keeps the detective from searching his home, in a word; null — nothing does. */
  lack(p: Person): string | null {
    if (this.isScene(p)) return null;
    const q = this.of(p);
    return !q || q.phase === 'drive' ? 'патруль в пути' : q.phase === 'go' ? 'патруль поднимается' : q.told ? null : 'сначала к патрульному у двери';
  }
  /** For the board and the quests. */
  state(p: Person): string {
    const q = this.of(p);
    return !q ? '' : q.phase === 'drive' ? 'патруль едет опечатать' : q.phase === 'go' ? 'патруль на месте' : q.phase === 'on' ? 'опечатано, у двери патрульный' : '';
  }
  /** Whether this door is taped over: nobody opens it but the man at it. */
  taped(d: { b: number; kind: string; unit: number }): boolean {
    return this.all.some((q) => q.taped && this.isDoor(q, d));
  }
  private isDoor(q: Post, d: { b: number; kind: string; unit: number }) {
    const u = this.h.city.units[q.unit];
    return d.b === u.b && (u.kind === 'house' ? d.kind === 'front' : d.kind === 'unit' && d.unit === u.id);
  }
  /** Someone is within the walls of this home. */
  private within(unit: number, w: { b: number; f: number; x: number; y: number }): boolean {
    const u = this.h.city.units[unit], b = this.h.city.buildings[u.b];
    if (w.b !== b.id) return false;
    const fl = b.floors[w.f], ri = fl?.room[Math.floor(w.y - b.y) * b.w + Math.floor(w.x - b.x)] ?? -1;
    return ri >= 0 && fl.rooms[ri].unit === unit;
  }
  /** They have come to hold this home: nobody of the household answers its door any more. */
  holds(unit: number) { return this.all.some((q) => q.unit === unit && !q.guard && (q.phase === 'go' || q.phase === 'on')); }
  /** He is let in, and the home stands as they left it: it can be looked through. */
  lets(unit: number) { return this.all.some((q) => q.unit === unit && q.phase === 'on' && q.told && !q.guard); }
  detIn(unit: number) { return this.within(unit, this.h.det); }

  // ---- the way there ----

  /** Torn has signed: a car goes at once. */
  send(p: Person) {
    const had = this.of(p);
    // The one who stood there for a witness has it to hold now.
    if (had?.guard) {
      had.guard = undefined;
      if (had.phase === 'on') this.hold(had, this.h.now());
      return;
    }
    if (p.home === null || had || this.isScene(p)) return;
    this.go(p.home);
  }
  /** For a witness who is afraid: till seven in the morning. */
  guard(p: Person) {
    if (p.home === null || this.of(p) || this.isScene(p)) return;
    const now = this.h.now(), DAY = 24 * 3600, seven = Math.floor(now / DAY) * DAY + 7 * 3600;
    this.go(p.home, seven > now + 2 * 3600 ? seven : seven + DAY);
  }
  private go(unit: number, guard?: number) {
    const { squad, police } = this.ui, { city } = this.h, now = this.h.now(), b = city.buildings[city.units[unit].b];
    const base = squad.doorSpot(police), to = squad.doorSpot(b);
    const q: Post = { unit, ...(guard && { guard }), phase: 'drive', car: base && to ? squad.send(base, to, now + OFF) : null, men: [], at: 0, out: [], taped: false, told: false, home: [], came: [] };
    this.all.push(q);
    // No street a car can come by: they are simply there.
    if (q.car) this.meet(q); else this.arrive(q, now);
  }
  private meet(q: Post) {
    if (!q.car) return;
    q.car.onThere = q.phase === 'drive' ? (t) => this.arrive(q, t) : q.phase === 'call' ? (t) => this.leave(q, t) : null;
  }
  /** Out of the car, up to the door, each to his own side of it. */
  private arrive(q: Post, t: number) {
    const from = q.car?.walk() ?? this.outside(q), taken: Pt[] = [];
    q.at = t;
    q.men = [0, 1].map((n) => {
      const p = nobody(20 + n, from, t), s = this.byDoor(q, 1.2, taken), t0 = t + n * 1.5;
      taken.push(at(this.h.city, s));
      const way = this.to(p, t0, s);
      p.segs = [...cutAt(p.segs!, t0), ...way.segs];
      q.at = Math.max(q.at, way.t);
      return { n, p, t1: Infinity, down: null };
    });
    q.phase = 'go';
    this.ui.renderBoard();
  }

  // ---- places ----

  private get city() { return this.h.city; }
  private building(q: Post): Building { return this.city.buildings[this.city.units[q.unit].b]; }
  /** The door, the town's tiles, its middle; `f`: the floor it is on, −1 — it gives on the street. */
  private door(q: Post): Pt & { f: number } {
    const u = this.city.units[q.unit], b = this.building(q), d = u.kind === 'house' ? null : unitDoor(b, u.floor, u.id);
    return d ? { x: b.x + d.x + 0.5, y: b.y + d.y + 0.5, f: u.floor } : { x: b.door.x + 0.5, y: b.door.y + 0.5, f: -1 };
  }
  private outside(q: Post): Pt { const b = this.building(q); return { x: b.door.x, y: b.door.y + (b.front === 'S' ? 1 : -1) }; }
  /** A free place outside by the door, not right before it. */
  private byDoor(q: Post, off: number, taken: Pt[], what = 'на посту'): Place {
    const u = this.city.units[q.unit], b = this.building(q), d = this.door(q);
    if (d.f < 0) { const o = this.outside(q), s = beside(this.city, { x: o.x + 0.5, y: o.y + 0.5 }, off, [...taken, { x: o.x + 0.5, y: o.y + 0.5 }]); return { k: 'out', x: s.x, y: s.y, what }; }
    const o = unitDoor(b, u.floor, u.id)!, front = { x: b.x + o.ox + 0.5, y: b.y + o.oy + 0.5 }, fl = b.floors[d.f];
    const s = standBy(b, d.f, d.x, d.y, off + 0.4, (ri) => fl.rooms[ri].unit < 0, [front, ...taken]) ?? { f: d.f, x: o.ox, y: o.oy };
    return { k: 'in', b: b.id, f: s.f, x: s.x, y: s.y, unit: -1, what };
  }
  /** Where one of the household waits: on the landing; at a house — in the hall, or by the door if he has come from the street. */
  private waits(q: Post, p: Person, came: boolean): Place {
    const taken = [...q.men, ...q.out].filter((o) => o.p !== p).map((o) => { const s = o.p.segs![o.p.segs!.length - 1]; return s.k === 'stay' ? at(this.city, s.place) : { x: -9, y: -9 }; });
    const what = 'ждёт у двери', d = this.door(q), b = this.building(q);
    if (d.f >= 0 || came) return this.byDoor(q, 2, taken, what);
    const fl = b.floors[0], mine = (ri: number) => fl.rooms[ri].unit === q.unit, hall = (ri: number) => mine(ri) && fl.rooms[ri].type === 'hall';
    const inner = { x: d.x, y: d.y + (b.front === 'S' ? -1 : 1) };
    const s = standBy(b, 0, d.x, d.y, 2, hall, [inner, ...taken]) ?? standBy(b, 0, d.x, d.y, 2, mine, [inner, ...taken]);
    return s ? { k: 'in', b: b.id, f: s.f, x: s.x, y: s.y, unit: q.unit, what } : this.byDoor(q, 2, taken, what);
  }
  /** From wherever he is at t to a place, and there he stays. */
  private to(p: Person, t: number, to: Place): { segs: Seg[]; t: number } { return travel(this.city, p, t, to); }

  // ---- the household ----

  /** Not theirs to order about just now: he is spoken with, or is being taken in. */
  private busy(p: Person) { const { ui } = this; return ui.talking === p || p.held !== undefined || ui.takedown.holds(p); }
  /** On his way through a house, and where no way can begin: on the stairs. */
  private onStairs(p: Person, t: number) {
    const w = locate(this.city, p, t), b = w.b >= 0 && w.moving ? this.city.buildings[w.b] : null;
    return !!b && !indoorPath(b, { f: w.f, x: Math.floor(w.x - b.x), y: Math.floor(w.y - b.y) }, 'door');
  }
  private folk(q: Post) { return this.city.units[q.unit].residents.map((id) => this.city.people[id]).filter((p) => p && !p.gone && p !== this.ui.k.victim && p !== this.ui.arrested && p !== this.ui.jailed?.p); }
  private keep(q: Post, p: Person, t: number, came: boolean) {
    // Between two floors no way can be worked out from where he is: a step later.
    if (this.onStairs(p, t)) return;
    const plan = p.away ?? p.segs!;
    p.away = undefined;
    const way = this.to(p, t, this.waits(q, p, came));
    p.segs = [...cutAt(p.segs!, t), ...way.segs];
    q.out.push({ p, plan, since: way.t, came, far: false });
    if (came) q.came.push({ p: p.id, t }); else q.home.push(p.id);
  }
  /** An hour by the door is enough: on with his evening, or, if it would have him at home, to somebody he knows. */
  private letGoFar(q: Post, o: Out, t: number) {
    const w = this.planned(o.plan, t);
    if (!this.isHome(q, w)) { this.rejoin(q, o, t); return; }
    const host = this.hostFor(q);
    if (!host) { o.since = t; return; }
    const way = this.to(o.p, t, host);
    o.p.segs = [...cutAt(o.p.segs!, t), ...way.segs];
    o.far = true;
  }
  /** Where his own evening has him at t, or is taking him. */
  private planned(plan: Seg[], t: number): Place | null { const s = plan.find((x) => x.t1 > t && x.k === 'stay'); return s?.k === 'stay' ? s.place : null; }
  private isHome(q: Post, pl: Place | null) { return pl?.k === 'in' && pl.unit === q.unit; }
  /** The same roof for the whole household: a friend's, a relative's; else the hospital's or the station's bench. */
  private hostFor(q: Post): Place | null {
    const { city } = this, P = city.people, B = this.building(q), what = 'ждёт у знакомых';
    const homes = this.folk(q).flatMap((p) => p.links.map((l) => P[l.to])).filter((x) => x?.resident && !x.gone && x.home !== null && x.home !== q.unit && x.home !== this.ui.k.unit.id && !this.all.some((z) => z.unit === x.home)).map((x) => city.units[x.home!]).filter((u) => city.buildings[u.b].id !== B.id);
    const taken = q.out.filter((o) => o.far).map((o) => { const s = o.p.segs![o.p.segs!.length - 1]; return s.k === 'stay' ? at(city, s.place) : { x: -9, y: -9 }; });
    for (const u of homes) {
      const b = city.buildings[u.b], fl = b.floors[u.floor], d = u.kind === 'house' ? null : unitDoor(b, u.floor, u.id);
      const s = standBy(b, u.floor, d ? b.x + d.x + 0.5 : b.door.x + 0.5, d ? b.y + d.y + 0.5 : b.door.y + 0.5, 3, (ri) => fl.rooms[ri].unit === u.id, taken);
      if (s) return { k: 'in', b: b.id, f: s.f, x: s.x, y: s.y, unit: u.id, what };
    }
    const b = city.buildings.find((x) => x.kind === 'hospital') ?? this.ui.police, s = standBy(b, 0, b.door.x + 0.5, b.door.y + 0.5, 3, () => true, taken);
    return s && { k: 'in', b: b.id, f: s.f, x: s.x, y: s.y, unit: -1, what: `ждёт: ${b.name}` };
  }
  /** Back to his own evening from where he is, as far on as it is by now. */
  private rejoin(q: Post, o: Out, t: number) {
    q.out = q.out.filter((x) => x !== o);
    o.p.segs = [...cutAt(o.p.segs!, t), ...backTo(this.city, o.p, o.plan, t)];
  }

  // ---- each frame ----

  tick(now: number) {
    for (const q of [...this.all]) this.step(q, now);
  }
  private step(q: Post, now: number) {
    const { ui } = this;
    // Whoever has been taken in is not theirs any more.
    q.out = q.out.filter((o) => o.p !== ui.arrested && o.p !== ui.jailed?.p);
    if (q.phase === 'go' && now >= q.at) this.takePost(q, now);
    if (q.phase === 'on' && q.guard) { if (ui.closed || now >= q.guard) this.finish(q, now); }
    else if (q.phase === 'on') {
      this.watch(q, now);
      if (ui.closed || (ui.homeDone(q.unit) && !this.detIn(q.unit))) this.finish(q, now);
    }
    if (q.phase === 'call' || q.phase === 'leave') for (const o of [...q.out]) if (!this.busy(o.p) && !this.onStairs(o.p, now)) this.rejoin(q, o, now);
    if (q.phase === 'leave' && !q.out.length && q.men.every((m) => now >= m.t1)) this.all = this.all.filter((x) => x !== q);
  }
  private takePost(q: Post, now: number) {
    const { ui } = this;
    q.phase = 'on';
    if (!q.guard) this.hold(q, now);
    const address = homeAddress(this.city, this.city.units[q.unit]);
    ui.ring(ui.dispatcher, `Диспетчер. Патруль на месте: ${address}. ${q.guard ? `Один наш остаётся у двери до ${hhmm(q.guard)}. Жильцам передали.` : q.home.length ? 'Жильцов вывели, один наш у двери.' : 'Дома никого. Дверь опечатали, один наш у двери.'}`);
    const car = q.car, second = q.men[1];
    if (car && second) {
      const t = now + HELPS, w = walkOut(this.city, second.p, t, car.walk());
      second.p.segs = [...cutAt(second.p.segs!, t), ...w.segs];
      second.t1 = w.t;
      ui.squad.retire(car, w.t + 3);
      q.car = null;
    } else q.men.splice(1);
    ui.renderBoard();
  }
  /** The home is held: out with them, and the tape on. */
  private hold(q: Post, now: number) {
    this.watch(q, now, true);
    // The detective already in there is not shut in: he has seen them come, and needs no telling.
    q.told = this.detIn(q.unit);
    q.taped = !q.told;
    this.h.shutHome?.(q.unit, q.taped);
  }
  /** Those inside out, those who come home kept by the door, and after an hour let go. */
  private watch(q: Post, now: number, first = false) {
    const d = this.door(q), b = this.building(q);
    for (const p of this.folk(q)) {
      if (q.out.some((o) => o.p === p)) continue;
      const w = locate(this.city, p, now);
      if (this.busy(p)) { if (first && this.within(q.unit, w)) (q.late ??= []).push(p.id); continue; }
      if (w.car || w.place?.k === 'edge') continue;
      const inside = this.within(q.unit, w);
      const close = Math.hypot(w.x - d.x, w.y - d.y) < 2.2 && (d.f < 0 ? w.b < 0 : w.b === b.id && w.f === d.f);
      // Past the door on his way elsewhere is not coming home.
      const homeward = close && this.isHome(q, this.planned(p.segs!, now));
      // After the first look anyone found inside got there between two of them: he came home.
      if (inside || homeward) this.keep(q, p, now, !q.late?.includes(p.id) && (!first || !inside));
    }
    for (const o of [...q.out]) if (!o.far && now > o.since + KEPT && !this.busy(o.p) && !this.onStairs(o.p, now)) this.letGoFar(q, o, now);
  }
  /** Searched: the tape off, the people in again, a car for the man at the door. */
  private finish(q: Post, now: number) {
    const { squad, police } = this.ui;
    q.taped = false;
    const base = squad.doorSpot(police), to = squad.doorSpot(this.building(q));
    q.men = q.men.filter((m) => now < m.t1);
    if (base && to) { q.phase = 'call'; q.car = squad.send(base, to, now + OFF); this.meet(q); }
    else { q.phase = 'leave'; q.men = []; }
    this.ui.renderBoard();
  }
  private leave(q: Post, t: number) {
    q.phase = 'leave';
    let last = t;
    for (const m of q.men) {
      const w = walkOut(this.city, m.p, t, q.car!.walk());
      m.p.segs = [...cutAt(m.p.segs!, t), ...w.segs];
      m.t1 = w.t;
      last = Math.max(last, w.t);
    }
    this.ui.squad.retire(q.car!, last + 3);
    q.car = null;
  }

  // ---- the man at the door ----

  /** The one who stays, if the detective is within reach of him. */
  get inReach(): { unit: number; d: number; x: number; y: number } | null {
    const { det } = this.h, now = this.h.now();
    for (const q of this.all) {
      if (q.phase !== 'on' || !q.men[0]) continue;
      const w = locate(this.city, q.men[0].p, now), d = Math.hypot(w.x - det.x, w.y - det.y);
      if (w.b === det.b && (w.b < 0 || w.f === det.f) && d < 1.6) return { unit: q.unit, d, x: w.x, y: w.y };
    }
    return null;
  }
  /** What he has to say; heard out, he takes the tape off. */
  report(unit: number) {
    const q = this.all.find((x) => x.unit === unit && x.phase === 'on'), who = this.ui.cop;
    if (!q) return;
    if (q.guard) { this.dlg.show([{ who, text: `Тихо, детектив. Никто не подходил. Стою до ${hhmm(q.guard)}, как велено.` }]); return; }
    if (q.told) {
      const { ui } = this, F = ui.forensics.atHome(unit), miss = ui.roomMissed(unit), n = ui.markedIn(unit).length;
      if (ui.homeDone(unit)) { this.dlg.show([{ who, text: 'Всё забрали? Тогда выходите, и я снимаюсь.' }]); return; }
      const next = F ? `Криминалисты ${F === 'work' ? 'работают' : 'едут'}. Как увезут отмеченное, я снимаюсь.`
        : miss ? (miss.again ? `В ${miss.room} я бы на вашем месте глянул ещё раз.` : `В ${miss.room} вы, по-моему, ещё не смотрели.`)
        : n ? 'Вы, похоже, всё обошли. Зовите криминалистов, пусть пакуют.' : 'Брать здесь больше нечего. Скажете, и я снимаюсь.';
      const text = `Стою, детектив. Мимо меня никто не прошёл.${this.cameLine(q)}`;
      if (F || miss || n) { this.dlg.show([{ who, text }, { who, text: next }]); return; }
      this.dlg.choose(who, next, [{ text: 'Снимайтесь.', run: () => { this.dlg.close(); ui.endSearch(unit); } }], () => this.dlg.close(), 'Пока постойте');
      return;
    }
    const pages: Page[] = [{ who, text: this.stands(q) }, { who, text: `${this.cameLine(q).trim() || 'С тех пор к двери никто не подходил.'} Ничего не трогали. Проходите, я побуду здесь.` }];
    q.told = true;
    q.taped = false;
    this.h.shutHome?.(q.unit, false);
    this.dlg.show(pages);
    this.ui.renderBoard();
  }
  private name(id: number) { return this.city.people[id].name; }
  private stands(q: Post): string {
    const { ui } = this, P = this.city.people, owners = [...ui.warrants].map((id) => P[id]).filter((p) => p.home === q.unit);
    const place = this.city.units[q.unit].kind === 'house' ? 'в прихожей' : 'здесь, на площадке';
    const parts = [`Детектив. Мы на месте с ${hhmm(q.at)}.`];
    if (q.home.length) {
      const wait = q.home.filter((id) => q.out.some((o) => o.p.id === id && !o.far)), off = q.home.filter((id) => !wait.includes(id) && P[id] !== ui.arrested);
      parts.push(`${q.home.length === 1 ? `Дома ${he(P[q.home[0]], 'был', 'была')}` : 'Дома были'}: ${q.home.map((id) => this.name(id)).join(', ')}.`);
      if (wait.length) parts.push(`${wait.length === 1 ? 'Ждёт' : 'Ждут'} ${place}.`);
      if (off.length) parts.push('Больше часа держать не могли, отпустили. Внутрь не пускали.');
    }
    else parts.push('Дома никого не застали, дверь опечатали.');
    for (const p of owners) {
      if (ui.arrested === p) parts.push(ui.whereHeld(p) === 'в розыске' || ui.wild ? `${p.name} в бегах, сюда не ${he(p, 'приходил', 'приходила')}.` : `${p.name} у нас, так что ${he(p, 'его', 'её')} не ждём.`);
      else if (!q.home.includes(p.id) && !q.came.some((c) => c.p === p.id)) parts.push(`${p.name} дома не ${he(p, 'появлялся', 'появлялась')}.`);
    }
    return parts.join(' ');
  }
  private cameLine(q: Post): string {
    if (!q.came.length) return '';
    return ` ${cap(q.came.map((c) => `в ${hhmm(c.t)} ${he(this.city.people[c.p], 'пришёл', 'пришла')} ${this.name(c.p)}`).join(', '))}. Внутрь не ${q.came.length > 1 ? 'пускал никого' : 'пускал'}.`;
  }

  // ---- saves ----

  save(): PostsSave {
    const { units } = this.ui.squad, segs = (s: Seg[]) => packSegs(s, () => -1);
    return this.all.map((q) => ({ ...q, car: q.car ? units.indexOf(q.car) : -1,
      men: q.men.map((m) => ({ n: m.n, s: segs(m.p.segs!), t1: m.t1 === Infinity ? null : m.t1 })),
      out: q.out.map((o) => ({ ...o, p: o.p.id, plan: segs(o.plan) })) }));
  }
  /** `undefined`: from before there were any: whoever's home is still to be searched gets one now. */
  load(s: PostsSave | undefined) {
    const { ui } = this, P = this.city.people;
    this.all = [];
    if (!s) { if (!ui.closed) for (const id of ui.warrants) if (!ui.searched.has(id)) this.send(P[id]); return; }
    this.all = s.map((q) => ({ ...q, car: ui.squad.units[q.car] ?? null,
      men: q.men.map((m) => ({ n: m.n, t1: m.t1 ?? Infinity, down: null, p: { ...nobody(20 + m.n, { x: 0, y: 0 }, 0), segs: unpackSegs(m.s, () => undefined) } as Person })),
      out: q.out.map((o) => ({ ...o, p: P[o.p], plan: unpackSegs(o.plan, () => undefined) })) }));
    for (const q of this.all) this.meet(q);
  }

  // ---- drawing ----

  private seen(now: number) {
    return this.all.flatMap((q) => q.men.filter((m) => now < m.t1).map((m) => ({ m, w: locate(this.city, m.p, now), d: this.door(q) })));
  }
  figures(inside: boolean, seen: (b: number, f: number) => boolean, vx: number, vy: number, now: number): ((g: G) => void)[] {
    const { det } = this.h;
    return this.seen(now).filter(({ w }) => (w.b >= 0) === inside && (!inside || seen(w.b, w.f))).map(({ m, w, d }) => (g: G) => {
      // At his post: his back to the door, or his face to the detective come up to him.
      const near = w.b === det.b && Math.hypot(det.x - w.x, det.y - w.y) < 3, dx = w.moving ? w.dx : near ? det.x - w.x : w.x - d.x, dy = w.moving ? w.dy : near ? det.y - w.y : w.y - d.y;
      drawPerson(g, w.x * T - vx, w.y * T - vy, COP, dx, dy, now * 6 + m.n, w.moving);
    });
  }
  /** Where they are, for the doors they go through. */
  walkers(now: number) { return this.seen(now).map(({ w }) => ({ x: w.x, y: w.y, inside: w.b >= 0, moving: w.moving })); }
}

const at = (city: City, pl: Place): Pt => (pl.k === 'in' ? { x: city.buildings[pl.b].x + pl.x + 0.5, y: city.buildings[pl.b].y + pl.y + 0.5 } : { x: pl.x, y: pl.y });

/** From wherever he is at t to `to`, on foot, and there he stays: his segments from t, and when he is there. */
export function travel(city: City, p: Person, t: number, to: Place): { segs: Seg[]; t: number } {
  const w = locate(city, p, t);
  if (to.k === 'in') {
    // Under one roof: through the house, not round by the street.
    if (w.b === to.b) { const s = under(city, p, t, to); if (s) return s; }
    const out = walkOut(city, p, t, city.buildings[to.b].door), inn = walkInto(city, city.buildings[to.b].door, out.t, to);
    return { segs: [...out.segs, ...inn.segs], t: inn.t };
  }
  const out = walkOut(city, p, t, { x: Math.floor(to.x), y: Math.floor(to.y) });
  return { segs: [...out.segs, { k: 'stay', place: to, t0: out.t, t1: Infinity }], t: out.t };
}
function under(city: City, p: Person, t: number, to: Place & { k: 'in' }): { segs: Seg[]; t: number } | null {
  const b = city.buildings[to.b], w = locate(city, p, t);
  const x = Math.floor(w.x - b.x), y = Math.floor(w.y - b.y);
  // There is no way to where one stands already.
  const there = w.f === to.f && x === Math.floor(to.x) && y === Math.floor(to.y), ip = there ? [] : indoorPath(b, { f: w.f, x, y }, to);
  if (!ip) return null;
  const segs: Seg[] = [];
  let end = t;
  if (!Array.isArray(ip) && ip.length > 1) { const s = iwalk(b, ip, t); segs.push(s); end = s.t1; }
  segs.push({ k: 'stay', place: to, t0: end, t1: Infinity });
  return { segs, t: end };
}
/** Back into `plan` at t: to where it has him next, and on with it; come too late for that, the rest runs as much later. */
export function backTo(city: City, p: Person, plan: Seg[], t: number): Seg[] {
  const i = plan.findIndex((s) => s.k === 'stay' && s.t1 > t), next = plan[i] as Seg & { k: 'stay' };
  const way = travel(city, p, t, next.place), here = way.segs[way.segs.length - 1], end = Math.max(next.t1, way.t);
  here.t1 = end;
  const late = end - next.t1;
  return [...way.segs, ...plan.slice(i + 1).map((s) => (late > 0 ? shiftBy(s, late) : s))];
}

/**
 * Taking someone in: the detective says over the radio whom, and whether a patrol or the armed squad is to come; they
 * come in their own car, wait for him at the kerb, go to the man and stand round him. What he does then goes by who
 * he is (danger.ts) and is played out by the case (caseui.ts, `taken`); here are the call, the way there and those
 * who came: they run after him, one may be shot, and they go back to their car with him.
 */
import type { CaseUI, Host } from './caseui';
import type { Choice, Dialogue } from './dialogue';
import { SWAT_VAN } from './core/models';
import type { Spot as Kerb } from './core/roads';
import { standBy } from './crew';
import { enough, knownSigns, lackOf, type Force } from './danger';
import type { Unit } from './game/squad';
import { T, type Building, type City, type Person, type Place, type Pt } from './gen';
import { pavement } from './meeting';
import { cutAt, locate, runTo, walkInto, walkOut } from './move';
import { drawCorpse, drawPerson, type Look } from './paint';
import { packSegs, unpackSegs, type SegSave } from './save/pack';
import { he, hhmm } from './words';
import { world } from './world';

type G = CanvasRenderingContext2D;
/** One of those who came. `t1`: into the car, gone; `down`: shot, since when. */
export interface Man { n: number; p: Person; t1: number; down: number | null }
/** `drive`, `wait` at the kerb, `go` to him, `act`: he does what he does, `back` to the car. `here`: sent to where he stood, not to his home. */
interface Run { p: Person; force: Force; unit: Unit; here: boolean; phase: 'drive' | 'wait' | 'go' | 'act' | 'back'; since: number; at: number; tries: number; rung: boolean; men: Man[]; medic: Unit | null; /** Where he was found: he waits there. */ held: Place | null }
export interface TakedownSave {
  run: (Omit<Run, 'p' | 'unit' | 'men' | 'medic'> & { p: number; unit: number; medic: number; men: { n: number; s: SegSave[]; t1: number | null; down: number | null }[] }) | null;
}

/** They wait so long for him, or for the detective, game s. */
export const PATIENCE = 40 * 60;
/** From the call to the car's leaving. */
const OFF = 10;
/** Near enough to begin: the detective to the man or to the car, tiles. */
const NEAR = 18;
/** The ambulance stands so long. */
const LOADS = 40;
export const COP: Look = { coat: '#1e2a4a', hair: '#2a1c14', skin: '#d8a888', hat: 'cap', hatColor: '#141c34', umbrella: null };
/** Black from head to foot, the helmet a shade lighter. */
const SQUAD: Look = { coat: '#23262c', hair: '#23262c', skin: '#3a3e46', hat: 'cap', hatColor: '#454b55', umbrella: null };

export const nobody = (n: number, at: Pt, t: number) => ({ id: -40 - n, ox: 0, oy: 0, stays: [], segs: [{ k: 'stay', place: { k: 'out', x: at.x + 0.5, y: at.y + 0.5, what: 'на службе' }, t0: t - 1, t1: Infinity }] }) as unknown as Person;

/** From the car to round him, each to a place of his own; `at`: when all are there. */
export function goTo(city: City, count: number, from: Pt, t0: number, w: { b: number; f: number; x: number; y: number }): { men: Man[]; at: number } {
  const men: Man[] = [], taken: Pt[] = [];
  let at = t0;
  for (let n = 0; n < count; n++) {
    const t = t0 + n * 1.5, p = nobody(n, from, t), off = n < 2 ? 1.2 : 2.2;
    let way: ReturnType<typeof walkOut>;
    if (w.b >= 0) {
      const B = city.buildings[w.b], s = standBy(B, w.f, w.x, w.y, off, () => true, taken) ?? { f: w.f, x: Math.floor(w.x - B.x), y: Math.floor(w.y - B.y) };
      taken.push({ x: B.x + s.x + 0.5, y: B.y + s.y + 0.5 });
      way = walkInto(city, from, t, { k: 'in', b: B.id, f: s.f, x: s.x, y: s.y, unit: -1, what: 'на службе' });
    } else {
      const s = beside(city, w, off, taken);
      taken.push(s);
      way = walkOut(city, p, t, { x: Math.floor(s.x), y: Math.floor(s.y) });
      way.segs.push({ k: 'stay', place: { k: 'out', x: s.x, y: s.y, what: 'на службе' }, t0: way.t, t1: Infinity });
    }
    p.segs = [...cutAt(p.segs!, t), ...way.segs];
    at = Math.max(at, way.t);
    men.push({ n, p, t1: Infinity, down: null });
  }
  return { men, at };
}
/** A free tile of the pavement by a point in the street, its middle. */
export function beside(city: City, w: { x: number; y: number }, off: number, taken: Pt[]): Pt {
  let best: Pt = { x: Math.floor(w.x) + 0.5, y: Math.floor(w.y) + 0.5 }, least = Infinity;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = Math.floor(w.x) + dx + 0.5, y = Math.floor(w.y) + dy + 0.5, r = Math.hypot(x - w.x, y - w.y);
    if (r < 0.7 || !pavement(city, x, y) || taken.some((q) => q.x === x && q.y === y)) continue;
    if (Math.abs(r - off) < least) { least = Math.abs(r - off); best = { x, y }; }
  }
  return best;
}

export class Takedown {
  private run: Run | null = null;
  private seenNow: { m: Man; x: number; y: number; b: number; f: number; dx: number; dy: number; moving: boolean }[] = [];

  constructor(private ui: CaseUI, private dlg: Dialogue, private h: Host) {}

  // ---- whom, and may he ----

  /** Those there is enough against, the detective not having taken anyone yet. */
  get ripe(): Person[] {
    const { ui } = this;
    if (ui.arrested || ui.closed || ui.ruling.open || ui.ruling.missing) return [];
    return [...ui.known].map((id) => this.h.city.people[id]).filter((p) => p !== ui.k.victim && !p.gone && !ui.rescue.away(p) && enough(ui.groundsOf(p)));
  }
  /** On their way to him, or waiting: they can still be called off. */
  get due(): Person | null { return this.run && (this.run.phase === 'drive' || this.run.phase === 'wait') ? this.run.p : null; }
  get busy() { return !!this.run; }
  /** Something to say of it over the radio. */
  get wanted() { return !!this.due || (!this.run && this.ripe.length > 0); }
  /** How it stands, for the board. */
  get state() { const r = this.run; return !r ? '' : r.phase === 'drive' ? 'группа едет' : r.phase === 'wait' ? 'группа ждёт у входа' : 'идёт задержание'; }

  /** The detective sees him from where he stands. */
  private sees(p: Person) {
    const d = this.h.det, w = locate(this.h.city, p, this.h.now());
    return !w.car && w.place?.k !== 'edge' && w.b === d.b && (w.b < 0 || w.f === d.f) && Math.hypot(w.x - d.x, w.y - d.y) < 14;
  }
  /** Whether he is within his own four walls. */
  atHome(p: Person): boolean {
    const { city } = this.h, w = locate(city, p, this.h.now());
    if (p.home === null || w.b !== city.units[p.home].b) return false;
    if (w.place?.k === 'in') return w.place.unit === p.home;
    const b = city.buildings[w.b], ri = b.floors[w.f].room[Math.floor(w.y - b.y) * b.w + Math.floor(w.x - b.x)];
    return ri >= 0 && b.floors[w.f].rooms[ri].unit === p.home;
  }

  // ---- the call ----

  /** Over the radio: whom? */
  whom(back: () => void) {
    const { due, ripe, ui } = this;
    if (due) {
      this.dlg.choose(ui.dispatcher, `Группа за вами: ${due.name}. ${this.run!.phase === 'drive' ? 'Ещё в пути.' : 'Стоят у входа, ждут.'}`, [
        { text: 'Пусть ждут меня.', run: () => this.dlg.close() },
        { text: 'Отзовите. Я передумал.', run: () => { this.off(); this.dlg.show([{ who: ui.dispatcher, text: 'Отзываю. Передумать сейчас дешевле, чем потом.' }]); } },
      ], back, 'Назад', {});
      return;
    }
    if (ripe.length === 1) { this.ask(ripe[0]); return; }
    this.dlg.choose(ui.dispatcher, 'Группа задержания. Кого берём?', ripe.map((p) => ({ text: p.name, run: () => this.ask(p) })), back, 'Назад', {});
  }
  /** Him: is there enough, is there a paper if it is his home, and whom to send. */
  ask(p: Person) {
    const { ui } = this, D = ui.dispatcher, g = ui.groundsOf(p), shut = () => this.dlg.close();
    if (ui.ruling.open) { this.dlg.show([{ who: D, text: 'Кого и за что? Полковник пока считает, что убийства не было. Поговорите с ним.' }]); return; }
    if (ui.rescue.away(p)) { this.dlg.show([{ who: D, text: `${p.name}? Дома никого, соседи говорят, ${he(p, 'ушёл', 'ушла')} под утро. Попробуйте через час.` }]); return; }
    if (!enough(g)) { this.dlg.show([{ who: D, text: `${p.name}? Не могу послать людей. ${lackOf(g, !!this.ui.k.street)}` }]); return; }
    const here = this.sees(p), home = here ? this.atHome(p) : true;
    if (!here && p.home === null) { this.dlg.show([{ who: D, text: `Адреса у нас нет. Найдите ${he(p, 'его', 'её')} сами и вызывайте с места.` }]); return; }
    if (home && !ui.warrants.has(p.id)) {
      this.dlg.choose(D, `${here ? `${he(p, 'Он', 'Она')} у себя дома, а` : 'Ехать к нему домой? Для этого'} нужен ордер. Без подписи Торна наши через порог не пойдут. На улице можно и так.`, [
        { text: 'Поеду к Торну.', run: () => { shut(); if (ui.route?.label !== 'pros') ui.toggleWay('pros'); } },
        { text: 'Тогда дождусь на улице.', run: shut },
      ], shut, 'Назад', {});
      return;
    }
    ui.doubt(p, g, () => this.pick(p, here));
  }
  private pick(p: Person, here: boolean) {
    const { ui } = this, D = ui.dispatcher, shut = () => this.dlg.close();
    const signs = knownSigns(world(), this.h.city, p, ui.k.n);
    const disarmed = ui.k.clues.some((c) => c.kind === 'gun' && c.pid === p.id);
    const send = (force: Force) => () => { this.order(p, force, here); this.dlg.show([{ who: D, text: force === 'patrol' ? 'Патруль выезжает, двое. Без вас не начнут, ждите их на месте.' : 'SWAT выезжает. Будьте на месте, но под ногами у них не стойте.' }]); };
    const ch: Choice[] = [
      { text: 'Патруль.', mark: { text: 'если безоружен', cls: 'dim' }, run: send('patrol') },
      { text: 'SWAT.', mark: { text: 'если вооружён', cls: 'dim' }, run: send('swat') },
      { text: 'Что о нём известно?', run: () => this.dlg.show([{ who: D, text: disarmed ? `Пистолет у ${he(p, 'него', 'неё')} уже изъяли. Есть ли второй, база не знает.` : signs.length ? `${signs.map((s) => `${s.text} Источник: ${s.src}.`).join(' ')} ${signs.length === 1 ? 'Одно это ещё ничего не значит.' : 'По мне, так это уже разговор.'}` : 'Про оружие у нас ничего. Может, его и нет. А может, вы ещё не спросили тех, кто живёт рядом.' }], () => this.pick(p, here), shut) },
    ];
    this.dlg.choose(D, `${p.name}. Кого прислать? Ошибётесь — отвечать вам.`, ch, shut, 'Назад', {});
  }

  /** The kerb nearest to where he is, or to his home. */
  private kerb(p: Person, here: boolean): Kerb | null {
    const { squad } = this.ui, { city } = this.h, w = locate(city, p, this.h.now());
    if (!here && p.home !== null) return squad.doorSpot(city.buildings[city.units[p.home].b]);
    return w.b >= 0 ? squad.doorSpot(city.buildings[w.b]) : squad.spotNear(w.x, w.y);
  }
  order(p: Person, force: Force, here: boolean) {
    const { squad, police } = this.ui, now = this.h.now(), base = squad.doorSpot(police), to = this.kerb(p, here);
    // No street a car can come by: they are simply there.
    if (!base || !to) { this.ui.pin(p, now); this.ui.taken(p, force, null); return; }
    const unit = force === 'swat' ? squad.send(base, to, now + OFF, 'van', SWAT_VAN) : squad.send(base, to, now + OFF);
    this.run = { p, force, unit, here, phase: 'drive', since: 0, at: 0, tries: 0, rung: false, men: [], medic: null, held: null };
    this.meet();
    this.ui.renderBoard();
  }
  private meet() {
    const r = this.run!;
    if (r.phase === 'drive') r.unit.onThere = (t) => { r.phase = 'wait'; r.since = t; this.ui.renderBoard(); };
  }
  cancel() { if (this.due) this.off(); }
  /** Called off, or tired of waiting. */
  private off() {
    const r = this.run!;
    r.unit.onThere = null;
    this.ui.squad.retire(r.unit, this.h.now() + 2);
    this.run = null;
    this.ui.renderBoard();
  }

  // ---- at the place ----

  tick(now: number) {
    const r = this.run;
    this.seenNow = [];
    if (!r) return;
    if (r.phase === 'wait') this.wait(r, now);
    else if (r.phase === 'go' && now >= r.at) { r.phase = 'act'; this.ui.taken(r.p, r.force, r.unit); }
    if (r.medic && !this.ui.shooting && r.medic.state === 'there' && now > r.medic.since + LOADS) {
      r.men = r.men.filter((m) => m.down === null);
      this.ui.squad.retire(r.medic, now + 2);
      r.medic = null;
    }
    if (r.phase === 'back' && !r.medic && r.men.every((m) => now >= m.t1)) { this.run = null; return; }
    const { city } = this.h, him = locate(city, r.p, now);
    for (const m of r.men) {
      if (now >= m.t1) continue;
      const w = locate(city, m.p, now), to = w.moving ? w : { dx: him.x - w.x, dy: him.y - w.y };
      this.seenNow.push({ m, x: w.x, y: w.y, b: w.b, f: w.f, dx: to.dx, dy: to.dy, moving: w.moving });
    }
  }
  private wait(r: Run, now: number) {
    const { ui } = this, { city, det: d } = this.h, w = locate(city, r.p, now), k = r.unit.walk();
    const door = w.b >= 0 ? city.buildings[w.b].door : null;
    const there = !w.car && w.place?.k !== 'edge' && Math.hypot((door?.x ?? w.x) - k.x, (door?.y ?? w.y) - k.y) < 16;
    // Gone on while they drove: after him.
    if (!there && r.here && r.tries < 3 && !w.car && w.place?.k !== 'edge') {
      const to = this.kerb(r.p, true);
      r.tries++;
      if (to) { r.phase = 'drive'; ui.squad.go(r.unit, to, now + 2, null); this.meet(); return; }
    }
    const may = !this.atHome(r.p) || ui.warrants.has(r.p.id);
    const mine = (w.b >= 0 && d.b === w.b) || Math.hypot(d.x - w.x, d.y - w.y) < NEAR || Math.hypot(d.x - k.x, d.y - k.y) < NEAR;
    if (there && may && mine) { this.start(r, now, w); return; }
    if (!r.rung) {
      r.rung = true;
      const till = hhmm(r.since + PATIENCE);
      ui.ring(ui.dispatcher, !there ? `Диспетчер. Группа на месте, а ${he(r.p, 'его', 'её')} там нет. Подождут до ${till}.`
        : !may ? `Диспетчер. ${he(r.p, 'Он', 'Она')} уже дома, а ордера нет. Группа постоит у входа до ${till}. Выйдет — возьмут.`
        : `Диспетчер. Группа на месте и ждёт вас. До ${till}, потом у них другие вызовы.`);
    }
    if (now > r.since + PATIENCE) { this.off(); ui.ring(ui.dispatcher, 'Диспетчер. Группа не дождалась и уехала. Понадобится — зовите снова.'); }
  }
  private start(r: Run, now: number, w: { b: number; f: number; x: number; y: number }) {
    const held = this.ui.pin(r.p, now);
    const { men, at } = goTo(this.h.city, r.force === 'swat' ? 4 : 2, r.unit.walk(), now + 1, w);
    Object.assign(r, { phase: 'go', held, men, at: at + 1 });
    if (r.force === 'swat') this.ui.ring(this.ui.dispatcher, 'Диспетчер. SWAT пошёл. Детектив, за машину и голову вниз.');
    this.ui.renderBoard();
  }

  // ---- what becomes of them, as the case plays it out ----

  /** He is theirs, or gone: back to the car. `rides`: he goes in their own; else it leaves with them alone. */
  back(t: number, rides: boolean) {
    const r = this.run;
    if (!r || r.phase === 'back' || r.phase === 'drive' || r.phase === 'wait') return;
    r.phase = 'back';
    let last = t;
    r.men.forEach((m, i) => {
      if (m.down !== null) return;
      const w = walkOut(this.h.city, m.p, t + i * 0.7, r.unit.walk());
      m.p.segs = [...cutAt(m.p.segs!, t + i * 0.7), ...w.segs];
      m.t1 = w.t;
      last = Math.max(last, w.t);
    });
    if (!rides) this.ui.squad.retire(r.unit, last + 3);
    r.at = last;
    // Nobody to come for the one who was shot: the others see to him.
    if (!r.medic) r.men = r.men.filter((m) => m.down === null);
  }
  /** He runs, and they after him, slower than he is. */
  chase(t: number, to: Building, hide: Place) {
    for (const m of this.run?.men ?? []) {
      if (m.down !== null) continue;
      const w = runTo(this.h.city, m.p, t + 1.5 + m.n * 0.8, to.door, hide, 1.9);
      m.p.segs = [...cutAt(m.p.segs!, t + 1.5 + m.n * 0.8), ...w.segs];
    }
  }
  /** One of them is hit; an ambulance is on its way. */
  hit(t: number) {
    const r = this.run, m = r?.men[0], { squad, police } = this.ui, { city } = this.h;
    if (!r || !m) return;
    m.down = t;
    const from = squad.doorSpot(city.buildings.find((b) => b.kind === 'hospital') ?? police), to = this.kerb(r.p, true);
    if (from && to) r.medic = squad.send(from, to, t + 20, 'ambulance');
  }
  /** He is being taken: not a man to talk to. */
  holds(p: Person) { const r = this.run; return !!r && r.p === p && (r.phase === 'go' || (r.phase === 'act' && this.ui.wild)); }
  /** The car waits for all of them. */
  leavesAt(p: Person) { const r = this.run; return r && r.p === p && r.phase === 'back' ? r.at + 1 : 0; }
  /** The car they came in, if he can be put in it. */
  carFor(p: Person): Unit | null { const r = this.run; return r && r.p === p && r.phase === 'act' && r.unit.state === 'there' ? r.unit : null; }

  // ---- saves ----

  save(): TakedownSave {
    const r = this.run, { units } = this.ui.squad;
    return { run: r && { ...r, p: r.p.id, unit: units.indexOf(r.unit), medic: r.medic ? units.indexOf(r.medic) : -1, men: r.men.map((m) => ({ n: m.n, s: packSegs(m.p.segs!, () => -1), t1: m.t1 === Infinity ? null : m.t1, down: m.down })) } };
  }
  load(s: TakedownSave | undefined) {
    const { units } = this.ui.squad, r = s?.run;
    this.run = null;
    if (!r || !units[r.unit]) return;
    this.run = { ...r, p: this.h.city.people[r.p], unit: units[r.unit], medic: units[r.medic] ?? null,
      men: r.men.map((m) => ({ n: m.n, t1: m.t1 ?? Infinity, down: m.down, p: { ...nobody(m.n, { x: 0, y: 0 }, 0), segs: unpackSegs(m.s, () => undefined) } as Person })) };
    this.meet();
    if (r.phase === 'go' && r.held) this.ui.pin(this.run.p, this.h.now(), r.held);
  }

  // ---- drawing ----

  figures(inside: boolean, seen: (b: number, f: number) => boolean, vx: number, vy: number, now: number, top: (g: G) => boolean): ((g: G) => void)[] {
    const swat = this.run?.force === 'swat', aims = this.run?.phase === 'act' || this.run?.phase === 'go';
    return this.seenNow.filter((q) => (q.b >= 0) === inside && (!inside || seen(q.b, q.f))).map((q) => (g: G) => {
      const x = q.x * T - vx, y = q.y * T - vy, look = swat ? SQUAD : COP;
      if (q.m.down !== null) { if (top(g)) drawCorpse(g, x, y, 'W', look, 'curled', { seed: 77 + q.m.n, free: () => true }); return; }
      drawPerson(g, x, y, look, q.dx, q.dy, now * 6 + q.m.n, q.moving);
      // The squad's rifles, held ahead.
      if (!swat || !aims || !top(g)) return;
      const d = Math.hypot(q.dx, q.dy) || 1, ux = q.dx / d, uy = q.dy / d;
      g.fillStyle = '#0c0d10';
      for (let i = 4; i < 10; i++) g.fillRect(Math.round(x + ux * i - uy * 2), Math.round(y + uy * i + ux * 2), i < 7 ? 2 : 1, i < 7 ? 2 : 1);
    });
  }
  /** Where they are, for the doors they go through. */
  get walkers() { return this.seenNow.filter((q) => q.m.down === null).map((q) => ({ x: q.x, y: q.y, inside: q.b >= 0, moving: q.moving })); }
}

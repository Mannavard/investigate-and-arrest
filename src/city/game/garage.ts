/**
 * Game: a car of his own. The used-car lot (one of the open lots in the district): cars noses to the
 * street, a card on each windscreen, the seller at his booth by day. E at a car — look it over; F — look,
 * buy (his old car goes in part-exchange). His car stays where he left it, as a parked car the street
 * knows of (cats get on it). E at its door — he walks round to the driver's side and gets in; then
 * W/S/A/D drive it (core/handling.ts), Space is the handbrake, E stopped — out, F — what can be done.
 *
 * Also the patrol cars standing at a crime scene, lights going.
 *
 * Kept between visits (localStorage): his money and which car he has. The car waits at the kerb nearest
 * where the day begins.
 */
import type { Tone } from '../toast';
import { row, type CardOf } from '../card';
import { MW, NX, NY, T, type City, type Parked } from '../gen';
import { corners, drawCarAt, drawFlash, shade } from '../paint';
import type { MenuItem } from '../menu';
import type { Body, World } from '../engine/world';
import { headlights, type Glow } from '../engine/draw';
import type { Pt } from '../engine/geom';
import { box, circle } from '../engine/shapes';
import { CAR, Layer } from '../core/bodies';
import { Handling, type Controls, type Post } from '../core/handling';
import { DREAM, MODELS, SALE_COLORS, SALE_IDS, money, type CarModel, type ModelId } from '../core/models';
import { OPP, angleOf, doorKerb, kerbAt, laneAt, pt, stopNear, type H, type Spot } from '../core/roads';
import { leaveCar, type Animal } from '../animals';
import { pixelText } from '../font';

type Ctx = CanvasRenderingContext2D;
const SAVE = 'city.garage';
const TIP_KEYS = 'city.garage.tip.keys';
const TIP_DRIVE = 'city.garage.tip.drive';
/** The lot's hours (game seconds of the day). */
const OPEN = [8 * 3600, 23 * 3600];
/** What the lot gives for his old car, of what it cost. */
const PART_EX = 0.5;
const WALK = 3.2 * T;

export interface Rider { x: number; y: number; b: number; f: number; half: boolean; dx: number; dy: number; phase: number; moving: boolean }

export interface GarageHost {
  city: City;
  world: World;
  det: Rider;
  animals: Animal[];
  /** The game clock (s). */
  now(): number;
  keys: Set<string>;
  say(text: string, tone?: Tone): void;
  /** A menu that rides along with him (in the car). */
  menu(items: MenuItem[]): void;
  card(c: CardOf): void;
  drawDet(g: Ctx, x: number, y: number, dx: number, dy: number, phase: number, moving: boolean): void;
  /** The seller by his booth. */
  drawSeller(g: Ctx, x: number, y: number, dx: number, dy: number): void;
}

interface Beat { dur: number; run: (k: number) => void; done?: () => void }
interface Own { model: CarModel; color: string; entry: Parked; idx: number; drive: Handling }

/** In a save, beside `city.garage` (his money, which car): where it stands; the lot's stock, null — sold. */
export interface GarageSave { own: { x: number; y: number; a: number; v: number; steer: number } | null; driving: boolean; hazards: boolean; lot: ([ModelId, string] | null)[]; day: number }

export class Garage {
  cash: number;
  own: Own | null = null;
  state: 'foot' | 'boarding' | 'driving' | 'alighting' = 'foot';
  hazards = false;
  /** The driver's door: 0 shut … 1 open. */
  door = 0;
  /** Him while getting in or out (world px). */
  readonly man = { x: 0, y: 0, dx: 0, dy: 1, phase: 0, moving: false, shown: false };
  /** Patrol cars at the scene. */
  private patrol: Parked[] = [];
  private posts: Post[] = [];
  private beats: Beat[] = [];
  private beatT = 0;

  constructor(private h: GarageHost, start: Pt, cash0?: number) {
    const s = JSON.parse(localStorage.getItem(SAVE) ?? '{}') as { cash?: number; model?: ModelId; color?: string };
    this.cash = cash0 ?? s.cash ?? 12000;
    const { city } = h;
    this.lot = [...(city.dealer?.cars ?? [])];
    // What a car can't go through and the world has no body for.
    for (const l of city.lamps) this.posts.push({ x: l.x, y: l.y, r: 2 });
    for (const t of city.trees) this.posts.push({ x: t.x, y: t.y, r: 3 });
    for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) for (const [x, y] of corners(i, j)) this.posts.push({ x, y, r: 2 });
    const d = city.dealer;
    if (d) {
      const bx = (d.booth.x + d.booth.w / 2) * T, by = (d.booth.y + d.booth.h / 2) * T;
      h.world.add(Layer.PARKED, box((d.booth.w * T) / 2 - 2, (d.booth.h * T) / 2 - 2), bx, by, 0, 'booth');
    }
    if (s.model && MODELS[s.model] && !MODELS[s.model].service) {
      const sp = this.kerbNear(start);
      if (sp) this.make(MODELS[s.model], s.color ?? '#38383e', sp);
    }
  }

  get holds() { return this.state !== 'foot'; }
  get driving() { return this.state === 'driving'; }
  /** Its speed while he drives (px/s), for the engine's sound. */
  get speed() { return this.state === 'driving' ? this.own!.drive.v : 0; }
  get hidesDet() { return this.holds; }
  private save() { localStorage.setItem(SAVE, JSON.stringify({ cash: this.cash, model: this.own?.model.id, color: this.own?.color })); }

  // ---- saves ----

  /** The lot as it was at the start of the night. */
  private lot: Parked[];
  /** Getting out: where he will stand (world px). */
  landing: Pt | null = null;

  saved(): GarageSave {
    const D = this.own?.drive, cars = this.h.city.dealer?.cars ?? [];
    return {
      own: D ? { x: D.x, y: D.y, a: D.a, v: D.v, steer: D.steer } : null, driving: this.state === 'driving', hazards: this.hazards,
      lot: this.lot.map((e) => (cars.includes(e) ? [e.model ?? 'sedan', e.color] : null)), day: this.day,
    };
  }
  load(s: GarageSave) {
    this.day = s.day;
    this.lot.forEach((e, i) => {
      const was = s.lot[i];
      if (was) { [e.model, e.color] = was; return; }
      // Sold: it is his, or gone in part-exchange since.
      const cars = this.h.city.dealer!.cars, body = this.bodyOf(e);
      cars.splice(cars.indexOf(e), 1);
      if (body) body.off = true;
      e.x = e.y = -10000;
    });
    if (!s.own || !this.own) return;
    const { entry, drive: D } = this.own;
    this.h.world.move(D.body, s.own.x, s.own.y, s.own.a);
    Object.assign(entry, { x: s.own.x, y: s.own.y, a: s.own.a, horiz: Math.abs(Math.cos(s.own.a)) > 0.5 });
    this.hazards = s.hazards;
    if (!s.driving) return;
    this.state = 'driving';
    D.body.layer = Layer.CAR;
    D.v = s.own.v;
    D.steer = s.own.steer;
    entry.x = entry.y = -10000;
  }

  // ---- where a car stands ----

  /** A free kerb by this point (world px), or the lot's drive-out lane. */
  private kerbNear(p: Pt): { x: number; y: number; a: number } | null {
    const sp = kerbAt(this.h.city, p.x, p.y, 30 * T);
    if (sp && Math.abs(sp.lat - laneAt(sp.h, sp.road)) > 1) return this.pose(sp);
    const d = this.h.city.dealer;
    if (!d) return null;
    return { x: (d.x + 2) * T, y: (d.front === 'N' ? d.y + 4 : d.y + d.h - 4) * T, a: d.front === 'N' ? -Math.PI / 2 : Math.PI / 2 };
  }
  private pose(sp: Spot) { const [x, y] = pt(sp.h, sp.long, sp.lat); return { x, y, a: angleOf(sp.h) }; }

  /** A parked car of the street's that the game draws itself, with its body in the world. */
  private park(model: CarModel, color: string, p: { x: number; y: number; a: number }): [Parked, number, Body] {
    const entry: Parked = { x: p.x, y: p.y, a: p.a, horiz: Math.abs(Math.cos(p.a)) > 0.5, color, model: model.id, live: true };
    this.h.city.parked.push(entry);
    const body = this.h.world.add(Layer.PARKED, CAR, p.x, p.y, p.a, entry);
    return [entry, this.h.city.parked.length - 1, body];
  }
  private make(model: CarModel, color: string, p: { x: number; y: number; a: number }) {
    const [entry, idx, body] = this.park(model, color, p);
    this.own = { model, color, entry, idx, drive: new Handling(this.h.city, this.h.world, model, body, this.posts) };
  }
  private bodyOf(e: Parked) { return this.h.world.bodies(Layer.PARKED | Layer.CAR).find((b) => b.owner === e) ?? null; }

  /** The patrol at a crime scene: two cars at the kerb by its street door, lights going. */
  /** By the scene's door, or by a place out in a park (the town's tiles). */
  scene(b: Parameters<typeof doorKerb>[1] | { x: number; y: number; open: true }, far = false) {
    const { city } = this.h;
    const first = 'open' in b ? kerbAt(city, b.x * T, b.y * T, 30 * T) : doorKerb(city, b);
    if (!first) return;
    // Nearest kerb spots first, this side of the street, then across it.
    const tries: [H, number][] = [];
    for (const h of [first.h, OPP[first.h]]) for (const d of [0, 60, -60, 120, -120, 180, -180, ...(far ? [240, -240, 300, -300, 360, -360, 420, -420] : [])]) tries.push([h, first.long + d]);
    for (const [h, want] of tries) {
      if (this.patrol.length >= 2) break;
      // Only at the kerb: a car left out in the lane would stand in the traffic's way for good.
      const sp = stopNear(city, h, first.road, want, 3 * T);
      if (!sp || Math.abs(sp.lat - laneAt(sp.h, sp.road)) < 1) continue;
      const [entry] = this.park(MODELS.police, MODELS.police.service!.color, this.pose(sp));
      this.patrol.push(entry);
    }
  }

  // ---- what is in reach ----

  /** The car he stands at (his own, or one for sale), within an arm's length of its body. */
  private reach(): Parked | null {
    const d = this.h.det;
    if (d.b >= 0 || this.holds) return null;
    const cands = [...(this.h.city.dealer?.cars ?? []), ...(this.own ? [this.own.entry] : [])];
    let best: Parked | null = null;
    let bd = Infinity;
    for (const e of cands) {
      const m = MODELS[e.model ?? 'sedan'];
      const a = e.a ?? 0;
      const dx = d.x * T - e.x, dy = d.y * T - e.y;
      const lx = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - m.hl;
      const ly = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - m.hw;
      const dist = Math.hypot(Math.max(0, lx), Math.max(0, ly));
      if (dist < 14 && dist < bd) { bd = dist; best = e; }
    }
    return best;
  }
  /** The car in reach, for the mark over it (world px). */
  target(): { x: number; y: number } | null { const e = this.reach(); return e ? { x: e.x, y: e.y } : null; }
  /** The point of that car's body nearest him (world px): what he stands at, however long the car. */
  touch(): { x: number; y: number } | null {
    const e = this.reach();
    if (!e) return null;
    const m = MODELS[e.model ?? 'sedan'], c = Math.cos(e.a ?? 0), s = Math.sin(e.a ?? 0);
    const dx = this.h.det.x * T - e.x, dy = this.h.det.y * T - e.y;
    const lx = Math.max(-m.hl, Math.min(m.hl, dx * c + dy * s)), ly = Math.max(-m.hw, Math.min(m.hw, -dx * s + dy * c));
    return { x: e.x + lx * c - ly * s, y: e.y + lx * s + ly * c };
  }
  private isOwn(e: Parked) { return !!this.own && this.own.entry === e; }
  private open() { const t = this.h.now() % 86400; return t >= OPEN[0] && t < OPEN[1]; }
  private partEx() { return this.own ? Math.round((this.own.model.price * PART_EX) / 100) * 100 : 0; }

  /** E: get into his car, or look over one for sale. False if there's no car at hand. */
  act(): boolean {
    const e = this.reach();
    if (!e) return false;
    if (this.isOwn(e)) this.board();
    else this.inspect(e);
    return true;
  }

  /** F at a car. */
  menu(): MenuItem[] {
    const e = this.reach();
    if (!e) return [];
    const m = MODELS[e.model ?? 'sedan'];
    if (this.isOwn(e)) return [{ text: 'Сесть за руль', ok: true, run: () => this.board() }, { text: 'Осмотреть', ok: true, run: () => this.inspect(e) }];
    const pay = m.price - this.partEx();
    const items: MenuItem[] = [{ text: 'Осмотреть', ok: true, run: () => this.inspect(e) }];
    if (!this.open()) items.push({ text: 'Купить', ok: false, note: 'продавец придёт к восьми', run: () => {} });
    else items.push({
      text: this.own ? `Купить, сдав свою` : 'Купить',
      ok: this.cash >= pay,
      note: `${money(pay)} · у вас ${money(this.cash)}`,
      run: () => this.buy(e),
    });
    return items;
  }

  private buy(e: Parked) {
    const { city, say } = this.h;
    const m = MODELS[e.model ?? 'sedan'];
    const d = city.dealer!;
    this.cash -= m.price - this.partEx();
    if (this.own) {
      // The old one goes off the lot's way: it stands where it was, and is gone by the next time he looks.
      const o = this.own;
      leaveCar(this.h.animals, o.idx, true);
      o.drive.body.off = true;
      o.entry.x = o.entry.y = -10000;
    }
    d.cars.splice(d.cars.indexOf(e), 1);
    const body = this.bodyOf(e)!;
    this.own = { model: m, color: e.color, entry: e, idx: city.parked.indexOf(e), drive: new Handling(city, this.h.world, m, body, this.posts) };
    this.save();
    // The first time, the line also says how to get in.
    const tip = !localStorage.getItem(TIP_KEYS);
    if (tip) localStorage.setItem(TIP_KEYS, '1');
    say(`Продавец: «Ключи ваши». Осталось ${money(this.cash)}.${tip ? ' E у машины — сесть за руль.' : ''}`);
  }

  private inspect(e: Parked) {
    const m = MODELS[e.model ?? 'sedan'];
    const cv = document.createElement('canvas');
    cv.width = 56; cv.height = 28;
    const g = cv.getContext('2d')!;
    drawCarAt(g, 28, 14, 0, e.color, m.id);
    const bar = (n: number) => '■'.repeat(n) + '<span style="color:#4a4768">' + '■'.repeat(5 - n) + '</span>';
    const sp = Math.max(1, Math.min(5, Math.round((m.vmax - 95) / 25)));
    const ac = Math.max(1, Math.min(5, Math.round((m.accel - 30) / 18)));
    const own = this.isOwn(e);
    this.h.card({
      photo: cv, name: m.name, known: true, sub: m.kind,
      html: (own ? row('Хозяин', 'вы') : row('Цена', `${money(m.price)}${this.own ? ` <span class="dim">· за вашу дадут ${money(this.partEx())}</span>` : ''}`))
        + row('Скорость', bar(sp)) + row('Разгон', bar(ac)) + row('Заметна', bar(m.loud)) + row('Мест', String(m.seats))
        + `<div class="dim" style="margin-top:calc(var(--u) * 5)">${m.blurb}</div>`,
    });
  }

  // ---- getting in and out ----

  board() {
    const o = this.own!;
    const r = this.h.det;
    const D = o.drive;
    const L = (lx: number, ly: number) => { const ca = Math.cos(D.a), sa = Math.sin(D.a); return { x: D.x + ca * lx - sa * ly, y: D.y + sa * lx + ca * ly }; };
    const toLocal = (p: Pt) => { const dx = p.x - D.x, dy = p.y - D.y, ca = Math.cos(D.a), sa = Math.sin(D.a); return [dx * ca + dy * sa, -dx * sa + dy * ca]; };
    const m = this.man;
    Object.assign(m, { x: r.x * T, y: r.y * T, dx: r.dx, dy: r.dy, phase: r.phase, moving: false, shown: true });
    leaveCar(this.h.animals, o.idx);
    const hl = o.model.hl, hw = o.model.hw;
    const doorX = Math.round(hl * 0.15);
    const pts: Pt[] = [{ x: m.x, y: m.y }];
    const [lx, ly] = toLocal(pts[0]);
    // The nearer door, as anyone would: on the passenger's side he gets in there and slides across.
    const side = ly >= 0 ? 1 : -1;
    this.doorSide = side;
    const out = side * (hw + 7);
    // Standing off an end of it: round the corner first, never through the body. Beside it, a side
    // door is reached along that side.
    if (Math.abs(ly) < hw + 3 && Math.abs(lx) > hl) pts.push(L(Math.sign(lx) * (hl + 7), out));
    pts.push(L(doorX, out));
    this.beats = [];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) this.beats.push(this.walk(a, b)); }
    const face = () => { const p = L(doorX, 0); m.dx = p.x - m.x; m.dy = p.y - m.y; };
    this.beats.push(
      { dur: 0.3, run: (k) => { this.door = k; m.moving = false; face(); } },
      this.walk(L(doorX, out), L(doorX - 3, side * 2), face),
      { dur: 0.3, run: (k) => { m.shown = false; this.door = 1 - k; } },
      { dur: 0.05, run: () => {}, done: () => this.start() },
    );
    this.beatT = 0;
    this.state = 'boarding';
  }

  private start() {
    const o = this.own!;
    this.state = 'driving';
    o.drive.body.layer = Layer.CAR;
    o.drive.v = 0;
    o.drive.steer = 0;
    leaveCar(this.h.animals, o.idx, true);
    o.entry.x = o.entry.y = -10000;
    if (!localStorage.getItem(TIP_DRIVE)) { localStorage.setItem(TIP_DRIVE, '1'); this.h.say('W — газ, S — тормоз и назад, A/D — руль, пробел — ручник. E — выйти.'); }
  }

  /** Out on the driver's side, or the other if that is blocked; the car stays as a parked one. */
  alight(): boolean {
    const o = this.own!;
    const D = o.drive;
    if (Math.abs(D.v) > 6) return false;
    const L = (lx: number, ly: number) => { const ca = Math.cos(D.a), sa = Math.sin(D.a); return { x: D.x + ca * lx - sa * ly, y: D.y + sa * lx + ca * ly }; };
    const hw = o.model.hw;
    const doorX = Math.round(o.model.hl * 0.15);
    const clear = (p: Pt) => !this.h.world.any(circle(3.5), { x: p.x, y: p.y, a: 0 }, Layer.CAR | Layer.PARKED | Layer.PERSON, D.body) && this.walkable(p);
    let side = -1;
    if (!clear(L(doorX, -hw - 7))) { if (clear(L(doorX, hw + 7))) side = 1; else { this.h.say('Дверь не открыть: тесно.', 'no'); return true; } }
    D.v = 0;
    D.body.layer = Layer.PARKED;
    Object.assign(o.entry, { x: D.x, y: D.y, a: D.a, horiz: Math.abs(Math.cos(D.a)) > 0.5 });
    const m = this.man;
    const seat = L(doorX - 3, side * 2), out = this.landing = L(doorX, side * (hw + 7));
    Object.assign(m, { x: seat.x, y: seat.y, shown: false, moving: false });
    const face = () => { m.dx = out.x - seat.x; m.dy = out.y - seat.y; };
    face();
    this.doorSide = side;
    this.state = 'alighting';
    this.beats = [
      { dur: 0.3, run: (k) => { this.door = k; } },
      this.walk(seat, out, () => { m.shown = true; face(); }),
      {
        dur: 0.3, run: (k) => { this.door = 1 - k; m.moving = false; },
        done: () => {
          const r = this.h.det;
          Object.assign(r, { x: m.x / T, y: m.y / T, dx: m.dx, dy: m.dy, phase: m.phase, moving: false, b: -1, f: 0, half: false });
          m.shown = false;
          this.door = 0;
          this.state = 'foot';
          this.landing = null;
          this.save();
        },
      },
    ];
    this.beatT = 0;
    return true;
  }
  /** The door he gets in or out by (-1 the driver's, 1 the passenger's): the one drawn open. */
  private doorSide = -1;
  private walkable(p: Pt) {
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    return tx >= 0 && ty >= 0 && tx < MW && this.h.city.bidx[ty * MW + tx] < 0;
  }

  private walk(a: Pt, b: Pt, after?: (k: number) => void): Beat {
    const m = this.man;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let ph = -1;
    return {
      dur: Math.max(0.05, len / WALK),
      run: (k) => {
        if (ph < 0) ph = m.phase;
        m.x = a.x + (b.x - a.x) * k;
        m.y = a.y + (b.y - a.y) * k;
        if (len > 0.5) { m.dx = b.x - a.x; m.dy = b.y - a.y; }
        m.phase = ph + ((len * k) / T) * 4.5;
        m.moving = k < 1;
        after?.(k);
      },
    };
  }

  /**
   * A new day, new stock: the everyday cars on the lot change (the dream cars stay where they are),
   * so every model turns up there in a few days.
   */
  private day = -1;
  private restock() {
    const day = Math.floor(this.h.now() / 86400);
    if (day === this.day) return;
    const first = this.day < 0;
    this.day = day;
    if (first) return;
    const pool = SALE_IDS.filter((id) => !DREAM(id));
    let i = 0;
    for (const e of this.h.city.dealer?.cars ?? []) {
      if (e.model && DREAM(e.model)) continue;
      e.model = pool[(i * 3 + day * 2) % pool.length];
      const pal = MODELS[e.model].colors ?? SALE_COLORS;
      e.color = pal[(i * 5 + day * 3) % pal.length];
      i++;
    }
  }

  // ---- keys ----

  key(code: string, repeat: boolean): boolean {
    if (!this.holds) return false;
    if (this.state !== 'driving') return true;
    if (repeat) return code === 'KeyE' || code === 'KeyF';
    if (code === 'KeyE') { if (!this.alight()) this.h.say('На ходу не выйти.', 'no'); return true; }
    if (code === 'KeyF') {
      const D = this.own!.drive;
      this.h.menu([
        { text: 'Выйти', ok: Math.abs(D.v) <= 6, note: Math.abs(D.v) > 6 ? 'на ходу' : undefined, run: () => this.alight() },
        { text: this.hazards ? 'Выключить аварийку' : 'Включить аварийку', ok: true, run: () => { this.hazards = !this.hazards; } },
      ]);
      return true;
    }
    // The clock runs at its own pace while he drives; the plans and the torch still work.
    return /^Digit[1-4]$/.test(code) || code === 'Space';
  }

  // ---- time ----

  /** Real time: getting in and out; while driving he goes where the car goes. */
  tick(dt: number) {
    this.restock();
    if (this.state === 'boarding' || this.state === 'alighting') {
      const b = this.beats[0];
      if (b) {
        this.beatT += dt;
        const k = Math.min(1, this.beatT / b.dur);
        b.run(k);
        if (k >= 1) { this.beats.shift(); this.beatT = 0; b.done?.(); }
      }
    }
    if (this.state === 'driving') {
      const D = this.own!.drive;
      const r = this.h.det;
      r.x = D.x / T; r.y = D.y / T; r.b = -1; r.f = 0; r.half = false; r.moving = false;
    }
  }

  /** Game time (the traffic's small steps): the drive. */
  drive(dt: number) {
    if (this.state !== 'driving') return;
    const k = this.h.keys;
    const c: Controls = {
      gas: k.has('KeyW') || k.has('ArrowUp'), brake: k.has('KeyS') || k.has('ArrowDown'),
      left: k.has('KeyA') || k.has('ArrowLeft'), right: k.has('KeyD') || k.has('ArrowRight'), hand: k.has('Space'),
    };
    this.own!.drive.step(dt, c);
  }

  /** Where the view should look: ahead of the car at speed. */
  lookAhead(): Pt {
    if (this.state !== 'driving') return { x: 0, y: 0 };
    const D = this.own!.drive;
    const k = Math.max(-0.4, Math.min(1, D.v / 150)) * 70;
    return { x: Math.cos(D.a) * k, y: Math.sin(D.a) * k };
  }

  // ---- pictures ----

  /** Every car the game keeps (the lot's, his, the patrol), the man getting in or out, the lot itself. */
  draw(g: Ctx, vx: number, vy: number, sw: number, sh: number) {
    const { city } = this.h;
    const d = city.dealer;
    const inView = (x: number, y: number, m = 40) => x - vx > -m && y - vy > -m && x - vx < sw + m && y - vy < sh + m;
    if (d && inView((d.x + d.w / 2) * T, (d.y + d.h / 2) * T, d.w * T)) this.drawLot(g, vx, vy);
    for (const e of [...(d?.cars ?? []), ...this.patrol]) {
      if (!inView(e.x, e.y)) continue;
      drawCarAt(g, e.x - vx, e.y - vy, e.a ?? 0, e.color, e.model);
      if (d?.cars.includes(e)) {
        // The price card behind the windscreen.
        const m = MODELS[e.model ?? 'sedan'];
        const ca = Math.cos(e.a ?? 0), sa = Math.sin(e.a ?? 0);
        const wx = Math.round(e.x - vx + ca * (m.hl * 0.35)), wy = Math.round(e.y - vy + sa * (m.hl * 0.35));
        g.fillStyle = '#e8e2cc';
        g.fillRect(wx - 1, wy - 1, 3, 3);
        g.fillStyle = '#c8282a';
        g.fillRect(wx, wy, 1, 1);
      }
    }
    const o = this.own;
    if (!o) return;
    const D = o.drive;
    const m = this.man;
    if (m.shown) this.h.drawDet(g, m.x - vx, m.y - vy, m.dx, m.dy, m.phase, m.moving);
    if (D.body.off || !inView(D.x, D.y)) return;
    drawCarAt(g, D.x - vx, D.y - vy, D.a, o.color, o.model.id);
    if (this.door > 0.02) {
      const side = this.doorSide;
      const hw = o.model.hw, doorX = Math.round(o.model.hl * 0.15);
      g.save();
      g.translate(Math.round(D.x - vx), Math.round(D.y - vy));
      g.rotate(D.a);
      g.fillStyle = '#141a24';
      g.fillRect(doorX - 9, side < 0 ? -hw : hw - 2, 10, 2);
      // The leaf on its front hinge.
      g.translate(doorX + 1, side * hw);
      // Swung outward on its front hinge: away from the body on whichever side it is.
      g.rotate(-side * this.door * 1.1);
      g.fillStyle = shade(o.color, -0.12);
      g.fillRect(-10, -1, 10, 2);
      g.restore();
    }
  }

  /** The lot: bunting along the front, the seller's booth with its sign, the seller by day. */
  private drawLot(g: Ctx, vx: number, vy: number) {
    const d = this.h.city.dealer!;
    const fy = (d.front === 'N' ? d.y : d.y + d.h) * T - vy;
    const t = this.h.now();
    const cols = ['#c8282a', '#e8c040', '#2a6ab8', '#e8e2cc'];
    // Bunting on a wire between two poles, flags swaying a little.
    g.fillStyle = '#2a2a30';
    g.fillRect(d.x * T - vx, Math.round(fy) - 1, 2, 2);
    g.fillRect((d.x + d.w) * T - vx - 2, Math.round(fy) - 1, 2, 2);
    for (let x = d.x * T + 4, i = 0; x < (d.x + d.w) * T - 3; x += 4, i++) {
      g.fillStyle = cols[i % cols.length];
      const sway = Math.round(Math.sin(t / 3 + i) * 0.6);
      g.fillRect(x - vx, Math.round(fy) + sway, 2, 2);
    }
    const b = d.booth;
    const bx = b.x * T - vx, by = b.y * T - vy;
    g.fillStyle = '#1a1820';
    g.fillRect(bx + 1, by + 3, b.w * T, b.h * T - 2);
    g.fillStyle = '#4a4458';
    g.fillRect(bx, by + 2, b.w * T - 2, b.h * T - 4);
    g.fillStyle = '#5c5670';
    g.fillRect(bx + 1, by + 3, b.w * T - 4, 1);
    // The window onto the lot, lit while he's there.
    const open = this.open();
    const wy = d.front === 'N' ? by + 4 : by + b.h * T - 7;
    g.fillStyle = open ? '#e8c890' : '#22202c';
    g.fillRect(bx + 4, wy, b.w * T - 10, 2);
    pixelText(g, 'CARS', bx + 4, by + 8, open ? '#ffd27a' : '#6a6070');
    if (open) {
      // At the booth's window, on the lot's side of it.
      const sx = bx + (b.w * T) / 2, sy = d.front === 'N' ? by - 5 : by + b.h * T + 5;
      this.h.drawSeller(g, sx, sy, 0, d.front === 'N' ? -1 : 1);
    }
  }

  /** Lamps that stay bright through the night shading; the patrol's lights. Returns flashes to glow. */
  lamps(g: Ctx, vx: number, vy: number, t: number, dark: number): { x: number; y: number; rgb: string }[] {
    const out: { x: number; y: number; rgb: string }[] = [];
    this.patrol.forEach((e, i) => {
      const f = drawFlash(g, e.x - vx, e.y - vy, e.a ?? 0, 'police', t + i * 0.23);
      if (f) out.push({ x: f.x + vx, y: f.y + vy, rgb: f.rgb });
    });
    const o = this.own;
    if (!o || o.drive.body.off) return out;
    const D = o.drive;
    const { hl } = o.model;
    const px = (lx: number, ly: number) => { const ca = Math.cos(D.a), sa = Math.sin(D.a); return [Math.round(D.x - vx + ca * lx - sa * ly), Math.round(D.y - vy + sa * lx + ca * ly)]; };
    const lit = this.driving;
    if (lit && dark > 0.25) { g.fillStyle = '#fff6d8'; for (const oy of [-7, 6]) { const [a, b] = px(hl - 1, oy); g.fillRect(a - 1, b - 1, 2, 2); } }
    if (lit) {
      g.fillStyle = D.braking ? '#ff4040' : '#a02020';
      for (const oy of [-7, 6]) { const [a, b] = px(-hl, oy); g.fillRect(a - 1, b - 1, 2, 2); }
      if (D.reversing) { g.fillStyle = '#f0f0f0'; for (const oy of [-4, 3]) { const [a, b] = px(-hl, oy); g.fillRect(a - 1, b, 1, 1); } }
    }
    if (this.hazards && Math.floor(t * 2.6) % 2 === 0) {
      g.fillStyle = '#ffb030';
      for (const sd of [-1, 1]) for (const ox of [hl - 2, -hl + 1]) { const [a, b] = px(ox, sd * 9); g.fillRect(a - 1, b - 1, 2, 2); }
    }
    return out;
  }

  /** Its light on the night (world px on the light layer). */
  light(L: Ctx, glow: Glow, dark: number, flashes: { x: number; y: number; rgb: string }[]) {
    for (const f of flashes) glow(L, f.x, f.y, 34, f.rgb, 0.55 + 0.3 * dark);
    // The lot keeps a lamp on its dream cars all night.
    for (const e of this.h.city.dealer?.cars ?? []) if (e.model && DREAM(e.model)) glow(L, e.x, e.y, 46, '255,236,205', 0.85 * dark);
    const o = this.own;
    if (!o || o.drive.body.off || !this.driving) return;
    const D = o.drive;
    const ux = Math.cos(D.a), uy = Math.sin(D.a);
    const { hl } = o.model;
    if (dark >= 0.25)
      headlights(L, D, hl, 110, 0.22, 0.65 * dark);
    glow(L, D.x - ux * hl, D.y - uy * hl, 16, '255,40,40', D.braking ? 0.7 : 0.45);
    if (D.reversing) glow(L, D.x - ux * hl, D.y - uy * hl, 12, '240,240,240', 0.5);
  }
}

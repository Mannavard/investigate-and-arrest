/**
 * Game: taking a cab. F at the kerb — «Поймать такси»; E by its door — get in; then where to: the
 * places the case knows (or a few of the district's); F on the way — stop here or go elsewhere. The cab
 * itself (core/cab.ts) does the driving and the getting in and out; this is what is said and offered.
 */
import { MW, T, type Building, type City } from '../gen';
import type { Signal } from '../props';
import type { Tone } from '../toast';
import type { CaseUI } from '../caseui';
import type { MenuItem } from '../menu';
import type { World } from '../engine/world';
import { Cab, type CabEvent, type CabSave as Drive, type Rider } from '../core/cab';
import { doorKerb } from '../core/roads';
import type { Traffic } from '../core/traffic';
import { drawArm, drawCab, drawLamps, lightCab } from './taxiLook';
import type { Glow } from '../engine/draw';

type Ctx = CanvasRenderingContext2D;
const TIP = 'city.taxi.tip';

export interface TaxiHost {
  city: City;
  world: World;
  traffic: Traffic;
  det: Rider;
  look: { coat: string; skin: string };
  light(horiz: boolean): Signal;
  say(text: string, tone?: Tone): void;
  /** Show a menu that rides along with him. */
  menu(items: MenuItem[]): void;
  /** The detective's figure at screen px. */
  drawDet(g: Ctx, x: number, y: number, dx: number, dy: number, phase: number, moving: boolean): void;
  kase: CaseUI | null;
}

interface Place { label: string; b: Building }
export interface TaxiSave { cab: Drive; dest: { label: string; b: number } | null }

export class Taxi {
  readonly cab: Cab;
  private dest: Place | null = null;

  constructor(private h: TaxiHost) {
    this.cab = new Cab({ city: h.city, world: h.world, traffic: h.traffic, light: h.light, rider: h.det, on: (e) => this.on(e) });
  }

  /** He is the cab's: no walking, the cab moves him. */
  get holds() { return this.cab.holds; }
  /** The cab draws him (or he is inside it). */
  get hidesDet() { return this.cab.holds; }

  /** The driver has asked where to, and waits for the answer. */
  get asking() { return this.cab.state === 'choosing'; }
  /** The cab waits and he is at it: E gets in, before anything else in reach; it stands with him in it: E gets out. World px. */
  target(): { x: number; y: number } | null { const c = this.cab; return this.canLeave || (c.state === 'waiting' && c.canBoard()) ? { x: c.x, y: c.y } : null; }

  /** He can get out now: it stands, at its stop or at a light. */
  get canLeave() { return this.cab.state === 'riding' && this.cab.still; }
  private out() { if (!this.cab.still) this.h.say('На ходу не выйти.', 'no'); else if (!this.cab.alight()) this.h.say('Дверь не открыть: тесно.', 'no'); }

  private on(e: CabEvent) {
    const say = this.h.say;
    if (e === 'waiting' && !localStorage.getItem(TIP)) { localStorage.setItem(TIP, '1'); say('Такси ждёт. E — сесть.'); }
    if (e === 'seated') { say('Таксист: «Куда едем?»'); this.ask(); }
    if (e === 'there') say(this.dest ? `Приехали: ${this.dest.b.address}.` : 'Приехали.');
  }

  /** F on the street: hail one, or wave it off. */
  menu(): MenuItem[] {
    const c = this.cab;
    if (this.h.det.b >= 0) return [];
    if (c.state === 'coming' || c.state === 'waiting') return [{ text: 'Отпустить такси', ok: true, run: () => c.dismiss() }];
    if (c.state !== 'off') return [];
    const kb = c.kerb();
    return kb ? [{ text: 'Поймать такси', ok: true, run: () => { c.hail(kb); } }] : [];
  }

  key(code: string, repeat: boolean): boolean {
    const c = this.cab;
    if (repeat) return c.holds && (code === 'KeyE' || code === 'KeyF');
    if (c.state === 'waiting' && code === 'KeyE') { if (!c.canBoard()) return false; c.board(); return true; }
    if (c.state === 'choosing' && (code === 'KeyE' || code === 'KeyF')) { this.ask(); return true; }
    // E gets him out wherever it stands: in a jam, at a light, not only where he asked to go.
    if (c.state === 'riding' && code === 'KeyE') { this.out(); return true; }
    if (c.state === 'riding' && code === 'KeyF') { this.h.menu([{ text: 'Выйти', ok: c.still, note: c.still ? undefined : 'на ходу', run: () => this.out() }, { text: 'Остановить здесь', ok: true, run: () => this.stopHere() }, ...this.destItems()]); return true; }
    return c.holds && (code === 'KeyE' || code === 'KeyF');
  }

  // ---- where to ----

  /** The places the case knows of, else a few of the district's. */
  private places(): Place[] {
    const { city, kase } = this.h;
    const out: Place[] = [];
    const add = (label: string, b: Building | null | undefined) => { if (b && !out.some((o) => o.b === b)) out.push({ label, b }); };
    if (kase) {
      const r = kase.route;
      if (r) { const bi = city.bidx[Math.floor(r.y) * MW + Math.floor(r.x)]; if (bi >= 0) add('По маршруту', city.buildings[bi]); }
      if (!kase.k.moved || kase.trace.known) add('Место преступления', kase.k.b);
      add('Отдел', kase.police);
      add('Суд', kase.courthouse);
      add('Дом', kase.home?.b);
      for (const id of kase.known) {
        const p = city.people[id];
        if (p !== kase.k.victim && p.home !== null) add(p.name, city.buildings[city.units[p.home].b]);
      }
    } else for (const kind of ['police', 'bar', 'court', 'hospital', 'cafe', 'diner', 'shop']) { const b = city.buildings.find((x) => x.kind === kind); add(b?.name ?? '', b); }
    return out.slice(0, 8);
  }

  private destItems(): MenuItem[] {
    const c = this.cab;
    return this.places().map((p) => {
      const here = c.state !== 'riding' && Math.hypot((p.b.door.x + 0.5) * T - c.x, (p.b.door.y + 0.5) * T - c.y) < 8 * T;
      return { text: p.label, ok: !here, note: here ? 'здесь' : p.b.address, run: () => this.go(p) };
    });
  }

  private ask() { this.h.menu([...this.destItems(), { text: 'Выйти', ok: true, run: () => this.out() }]); }

  private go(p: Place) {
    const say = this.h.say;
    const to = doorKerb(this.h.city, p.b, this.h.world);
    const r = to ? this.cab.goTo(to) : 'none';
    if (r === 'none') { say('Таксист: «Туда не проехать».'); return; }
    if (r === 'turn') { say('Таксист: «Сейчас, за поворотом».'); return; }
    this.dest = p;
    say(`Таксист: «${p.b.address}, понял».`);
  }

  private stopHere() {
    if (!this.cab.pullOver()) { this.h.say('Таксист: «Тут не встать, чуть дальше».'); return; }
    this.dest = null;
    this.h.say('Таксист: «Здесь остановлю».');
  }

  // ---- saves ----

  /** Getting out: where he will stand (world px). */
  get landing() { return this.cab.landing; }
  save(): TaxiSave { return { cab: this.cab.save(), dest: this.dest && { label: this.dest.label, b: this.dest.b.id } }; }
  load(s: TaxiSave) {
    this.dest = s.dest && { label: s.dest.label, b: this.h.city.buildings[s.dest.b] };
    this.cab.load(s.cab);
    // Still sat there with the driver waiting for an address.
    if (this.asking) this.ask();
  }

  // ---- time and pictures ----

  tick(dt: number) { this.cab.tick(dt); }
  drive(dt: number) { this.cab.drive(dt); }
  draw(g: Ctx, vx: number, vy: number) { drawCab(g, this.cab, vx, vy, (x, y, dx, dy, ph, mv) => this.h.drawDet(g, x, y, dx, dy, ph, mv)); }
  drawArm(g: Ctx, vx: number, vy: number, t: number) { drawArm(g, this.cab, this.h.det, this.h.look, vx, vy, t); }
  lamps(g: Ctx, vx: number, vy: number, t: number) { drawLamps(g, this.cab, vx, vy, t); }
  light(L: Ctx, glow: Glow, dark: number, t: number) { lightCab(L, this.cab, glow, dark, t); }
}

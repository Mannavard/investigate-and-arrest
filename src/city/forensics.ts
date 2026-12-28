/**
 * The technicians: called over the radio, they come in their own van, work the scene while the town goes on, and take
 * the evidence and the body away; what is to be compared (a swab, clothes out of a search) they fetch from where it
 * was left. The detective carries nothing. Who walks where and when: crew.ts; here it is put to the case and drawn.
 */
import type { CaseUI } from './caseui';
import type { Clue, ClueKind } from './case';
import { atHome, atPlace, atScene, atStation, handAt, table, type Deed, type HomeThing, type SceneJob, type Show } from './crew';
import { CRIME_VAN } from './core/models';
import type { Spot as Kerb } from './core/roads';
import type { Unit } from './game/squad';
import { homeAddress, T, type Pt } from './gen';
import { drawPerson, type Look } from './paint';
import { lieOf } from './moved';
import { atSceneOf } from './street';
import { cap, hhmm } from './words';

type Ctx = CanvasRenderingContext2D;
type Stop = { k: 'scene' } | { k: 'flat' } | { k: 'pick'; b: number; f: number; x: number; y: number } | { k: 'home'; unit: number };
/** `drive`: to the first of the stops; `work`: there; `home`: back to the station; `unload`: at it. */
interface Run { unit: Unit; phase: 'drive' | 'work' | 'home' | 'unload'; stops: Stop[]; body: boolean; from: Pt; t0: number; job: SceneJob | null; /** At a home: what is to be packed there. */ bags?: HomeThing[]; done: number }
export interface ForensicsSave { run: (Omit<Run, 'unit'> & { unit: number }) | null; later: Stop[]; wrapped: boolean; table: boolean; flat?: boolean }

/** From the call to the van's leaving, game s. */
const PACK_UP = 20;
/** What the detective passed by is worked on after the rest: so much later, game s. */
export const LATE = 90 * 60;
const LOOK: Look = { coat: '#e4e8ec', hair: '#e4e8ec', skin: '#c89878', hat: 'hood', hatColor: '#d4dae0', umbrella: null };
/** A picture is taken every so many game seconds, the flash lasting so long. */
const SHOT = 7, FLASH = 0.5;

export class Forensics {
  private run: Run | null = null;
  private show: Show | null = null;
  /** Asked for while the van was on its way home already. */
  private later: Stop[] = [];
  /** The body: in its bag on the floor; on the table at the station. */
  wrapped = false;
  laid = false;
  /** Killed at home and found elsewhere: they have been to the home too. */
  flatDone = false;
  /** Those in sight of the town now. */
  private seenNow: NonNullable<ReturnType<typeof handAt>>[] = [];

  constructor(private ui: CaseUI) {}

  // ---- what there is for them ----

  /** None: nobody is dead (lost.ts), and there is nothing for them. */
  private get body() { return this.ui.k.clues.find((c) => c.kind === 'body'); }
  private stops() { return [...(this.run?.stops ?? []), ...this.later]; }
  /** Everything is gone from the scene. */
  get cleared() { return !!this.body?.taken; }
  /** The van is out, or being unloaded. */
  get out() { return !!this.run; }
  /** They are at the scene, or on their way to it. */
  get atScene(): 'drive' | 'work' | null { return !this.stops().some((s) => s.k === 'scene') ? null : this.run?.phase === 'work' && this.run.stops[0].k === 'scene' ? 'work' : 'drive'; }
  /** The scene is theirs to take, and nobody has asked them. */
  get sceneDue() { return !!this.body && !this.cleared && !this.atScene; }
  /** The same for where she was killed, when the body lay elsewhere (moved.ts). */
  get atFlat(): 'drive' | 'work' | null { return !this.stops().some((s) => s.k === 'flat') ? null : this.run?.phase === 'work' && this.run.stops[0].k === 'flat' ? 'work' : 'drive'; }
  /** He has been in there and seen what there is; they have not. */
  /** Neither they have been there, nor are on their way. */
  get flatOpen() { return !!this.ui.k.moved && !this.flatDone && !this.atFlat; }
  get flatDue() { const { k, trace } = this.ui; return this.flatOpen && trace.known && k.clues.some((c) => c.b === k.b.id && c.seen); }
  /** Nothing is left lying anywhere. */
  get allDone() { return this.cleared && (!this.ui.k.moved || this.flatDone); }
  /** What waits for them somewhere, with nobody sent for it yet. */
  get waiting(): Clue[] { return this.ui.k.clues.filter((c) => c.wait && !c.taken && !this.coming(c)); }
  coming(c: Clue) {
    const { wait } = c;
    if (!wait) return false;
    // A home they are at already: what is not on their list waits for another call.
    if (wait.unit !== undefined) { const { bags, stops } = this.run ?? {}, here = stops?.[0], i = this.ui.k.clues.indexOf(c); return this.stops().some((s) => s.k === 'home' && s.unit === wait.unit && !(bags && s === here && !bags.some((q) => q.c === i))); }
    return this.stops().some((s) => s.k === 'pick' && same(s, wait));
  }
  /** On their way to a home that is searched, or at work in it. */
  atHome(unit: number): 'drive' | 'work' | null { return !this.stops().some((s) => s.k === 'home' && s.unit === unit) ? null : this.run?.bags && this.run.stops[0].k === 'home' && this.run.stops[0].unit === unit ? 'work' : 'drive'; }
  /** Worth calling: there is something for them, and he knows of it. */
  get wanted() { return !this.ui.ruling.quiet && ((this.sceneDue && this.ui.k.clues.some((c) => c.seen && (c.kind === 'patrol' || c.kind === 'body' || c.takeable))) || this.flatDue || this.waiting.length > 0); }

  /** How it stands with a piece of evidence, in a few words. */
  stateOf(c: Clue): string {
    const at = this.ui.labReady(c);
    if (at) return this.ui.h.now() >= at ? 'готово, Картер ждёт' : `в лаборатории, к ${hhmm(at)}`;
    if (c.sent) return 'исследовано';
    if (c.taken) return 'везут в лабораторию';
    const at_ = this.where(c) === 'flat' ? this.atFlat : this.atScene;
    if (c.wait ? this.coming(c) : at_) return c.wait?.unit !== undefined ? (this.atHome(c.wait.unit) === 'work' ? 'криминалисты работают' : 'криминалисты едут') : c.wait || at_ === 'drive' ? 'криминалисты едут' : 'криминалисты работают';
    return this.ui.ruling.quiet ? 'лежит на месте' : 'ждёт криминалистов';
  }

  // ---- the call ----

  callScene() { this.ask({ k: 'scene' }); }
  callFlat() { this.ask({ k: 'flat' }); }
  /** At which of the two places a thing lies. */
  private where(c: Clue): 'scene' | 'flat' { return this.ui.k.moved && c.b >= 0 ? 'flat' : 'scene'; }
  callPicks() { for (const c of this.waiting) if (!this.coming(c)) this.ask(c.wait!.unit !== undefined ? { k: 'home', unit: c.wait!.unit } : { k: 'pick', ...c.wait! }); }
  private ask(s: Stop) {
    if (this.run && (this.run.phase === 'drive' || this.run.phase === 'work')) this.run.stops.push(s);
    else { this.later.push(s); if (!this.run) this.start(this.ui.h.now() + PACK_UP); }
  }

  private kerb(s: Stop): Kerb | null {
    const { squad, h, k } = this.ui, m = lieOf(k);
    if (m && s.k === 'scene') return squad.spotNear(m.track[0].x, m.track[0].y) ?? squad.spotNear(m.x, m.y);
    const b = s.k === 'scene' || s.k === 'flat' ? k.b.id : s.k === 'home' ? h.city.units[s.unit].b : s.b;
    return b >= 0 ? squad.doorSpot(h.city.buildings[b]) : s.k === 'pick' ? squad.spotNear(s.x, s.y) : null;
  }
  private start(t: number) {
    const stops = this.later.splice(0), { squad, police } = this.ui, base = squad.doorSpot(police), to = this.kerb(stops[0]);
    if (!base || !to) { this.atOnce(stops, t); return; }
    this.run = { unit: squad.send(base, to, t, 'van', CRIME_VAN), phase: 'drive', stops, body: false, from: { x: 0, y: 0 }, t0: 0, job: null, done: 0 };
    this.meet();
  }
  /** No street a van can come by: it is all simply done. */
  private atOnce(stops: Stop[], t: number) {
    for (const s of stops) {
      if (s.k === 'pick') { this.pick(s); continue; }
      if (s.k === 'home') { for (const h of this.bagsAt(s.unit)) { if (h.late) this.deed({ t, do: 'spotted', c: h.c }); this.deed({ t, do: 'packed', c: h.c }); } this.ui.fetched(s.unit); continue; }
      const job = this.jobNow(s.k);
      for (const kind of job.missed) this.deed({ t, do: 'found', kind });
      for (const kind of job.kinds) this.deed({ t, do: 'bag', kind });
      if (s.k === 'flat') { this.deed({ t, do: 'flat' }); continue; }
      this.deed({ t, do: 'lift' });
      this.deed({ t, do: 'table' });
      this.deed({ t, do: 'doctor' });
    }
    this.deed({ t, do: 'lab' });
  }
  /** What is to happen when the van pulls up: said again when a save is opened. */
  private meet() {
    const r = this.run!;
    r.unit.onThere = r.phase === 'drive' ? (t) => this.arrive(t) : r.phase === 'home' ? (t) => this.unload(t) : null;
  }

  private jobNow(at: 'scene' | 'flat'): SceneJob {
    const things = this.ui.k.clues.filter((c) => c.takeable && !c.taken && !c.wait && this.where(c) === at);
    return { kinds: things.map((c) => c.kind), missed: things.filter((c) => !c.seen).map((c) => c.kind) };
  }
  /** All that is marked in a home, and what he has passed by. */
  private bagsAt(unit: number): HomeThing[] {
    this.ui.passedBy(unit);
    return this.ui.k.clues.flatMap((c, i) => (c.wait?.unit === unit && !c.taken ? [{ c: i, f: c.wait.f, x: c.wait.x, y: c.wait.y, late: !c.seen }] : []));
  }
  private arrive(t: number) {
    const r = this.run!, s = r.stops[0], scene = s.k === 'scene' || s.k === 'flat';
    Object.assign(r, { phase: 'work', from: r.unit.walk(), t0: t, done: 0, job: s.k === 'scene' || s.k === 'flat' ? this.jobNow(s.k) : null, bags: s.k === 'home' ? this.bagsAt(s.unit) : undefined });
    this.lay();
    const d = this.ui.h.det;
    if (scene && !(this.ui.k.street || s.k === 'scene' && lieOf(this.ui.k) ? atSceneOf(this.ui.k, d) : d.b === this.ui.k.b.id)) this.ui.ring(this.ui.dispatcher, 'Диспетчер. Криминалисты на месте, разбирают чемоданы. Просили не дышать на улики.');
    this.ui.renderBoard();
  }
  private unload(t: number) {
    const r = this.run!;
    Object.assign(r, { phase: 'unload', from: r.unit.walk(), t0: t, done: 0, job: null });
    this.lay();
    this.ui.renderBoard();
  }
  /** Their work from here on, minute by minute. */
  private lay() {
    const r = this.run, { h, k, police } = this.ui;
    if (r?.phase === 'work') { const s = r.stops[0]; this.show = s.k === 'scene' || s.k === 'flat' ? atScene(h.city, k, r.from, r.t0, r.job!, s.k === 'flat') : s.k === 'home' ? atHome(h.city, s.unit, r.from, r.t0, r.bags ?? []) : atPlace(h.city, s, r.from, r.t0); }
    else this.show = r?.phase === 'unload' ? atStation(h.city, police, r.from, r.t0, r.body) : null;
  }

  tick(now: number) {
    const r = this.run, s = this.show;
    this.seenNow = [];
    if (!r || !s) return;
    while (r.done < s.deeds.length && now >= s.deeds[r.done].t) this.deed(s.deeds[r.done++]);
    if (now >= s.end) { this.onward(r, s.end); return; }
    for (const h of s.hands) { const p = handAt(this.ui.h.city, h, now); if (p) this.seenNow.push(p); }
  }
  /** Done here: to the next place, back to the station, or off. */
  private onward(r: Run, t: number) {
    const { squad, police } = this.ui;
    this.show = null;
    if (r.phase === 'unload') {
      squad.retire(r.unit, t + 5);
      this.run = null;
      if (this.later.length) this.start(t + PACK_UP);
      return;
    }
    const was = r.stops.shift()!;
    r.bags = undefined;
    if (was.k === 'scene' || was.k === 'flat') this.left(was.k);
    if (was.k === 'home') this.ui.fetched(was.unit);
    const to = r.stops.length ? this.kerb(r.stops[0]) : null, base = squad.doorSpot(police);
    if (r.stops.length && to) r.phase = 'drive';
    else {
      if (r.stops.length) this.atOnce(r.stops.splice(0), t);
      if (!base) { if (r.body) { this.deed({ t, do: 'table' }); this.deed({ t, do: 'doctor' }); } this.deed({ t, do: 'lab' }); squad.retire(r.unit, t + 5); this.run = null; return; }
      r.phase = 'home';
    }
    squad.go(r.unit, r.phase === 'drive' ? to! : base!, t + 4, null);
    this.meet();
    this.ui.renderBoard();
  }
  private left(at: 'scene' | 'flat') {
    const { ui } = this, late = ui.k.clues.filter((c) => c.late && this.where(c) === at).map((c) => c.name.toLowerCase());
    ui.ring(ui.dispatcher, `Диспетчер. Криминалисты закончили${at === 'flat' ? ' в доме: всё, что нашли, везут в лабораторию' : ': улики и тело везут в Отдел, доктор Крейн уже моет руки'}.${late.length ? ` Кстати, нашли то, о чём вы не говорили: ${late.join(', ')}. Ответ по этому будет позже.` : ''}`);
  }

  private pick(s: Stop) { if (s.k === 'pick') for (const c of this.ui.k.clues) if (c.wait && c.wait.unit === undefined && !c.taken && same(s, c.wait)) c.taken = true; }
  private deed(d: Deed) {
    const { ui } = this, { clues } = ui.k, of = (kind: ClueKind) => clues.find((c) => c.kind === kind)!;
    switch (d.do) {
      case 'found': { const c = of(d.kind); if (!c.seen) { c.late = true; ui.found(c); } break; }
      case 'bag': of(d.kind).taken = true; break;
      case 'spotted': { const c = clues[d.c]; c.seen = true; ui.spotted(c); break; }
      case 'packed': clues[d.c].taken = true; break;
      case 'wrap': this.wrapped = true; break;
      case 'lift': this.body!.taken = true; if (this.run) this.run.body = true; if (!lieOf(ui.k)) ui.cleared(); break;
      case 'flat': this.flatDone = true; ui.cleared(); break;
      case 'pick': if (this.run) this.pick(this.run.stops[0]); break;
      case 'table': this.laid = true; ui.bodyIn(); break;
      case 'doctor': ui.autopsy.begin(d.t); break;
      case 'lab': ui.toLab(clues.filter((c) => c.taken && !c.sent && c.kind !== 'body'), d.t); break;
    }
    ui.renderBoard();
  }

  // ---- saves ----

  save(): ForensicsSave {
    return { run: this.run && { ...this.run, unit: this.ui.squad.units.indexOf(this.run.unit) }, later: this.later, wrapped: this.wrapped, table: this.laid, ...(this.flatDone && { flat: true }) };
  }
  load(s: ForensicsSave) {
    const unit = s.run && this.ui.squad.units[s.run.unit];
    this.run = s.run && unit ? { ...s.run, unit } : null;
    Object.assign(this, { later: s.later, wrapped: s.wrapped, laid: s.table, flatDone: !!s.flat });
    if (this.run) this.meet();
    this.lay();
  }

  // ---- drawing ----

  /** Those on a floor (`b` −1: in the street), as the town draws its people; `top`: false while only shadows are laid. */
  figures(inside: boolean, seen: (b: number, f: number) => boolean, vx: number, vy: number, now: number, top: (g: Ctx) => boolean): ((g: Ctx) => void)[] {
    const figs = this.seenNow.filter((p) => (p.b >= 0) === inside && (!inside || seen(p.b, p.f)));
    const out = figs.map((p) => (g: Ctx) => {
      const x = p.x * T - vx, y = p.y * T - vy;
      drawPerson(g, x, y, LOOK, p.dx, p.dy, now * 6 + p.n, p.moving && !p.job);
      if (top(g)) this.tool(g, x, y, p, now);
    });
    const c = this.show?.carry;
    if (c && now >= c[0] && now < c[1]) {
      const a = figs.find((p) => p.n === 0), b = figs.find((p) => p.n === 1);
      if (a || b) out.unshift((g) => { if (top(g)) stretcher(g, a, b, vx, vy); });
    }
    return out;
  }
  /** Where they are, for the doors they go through. */
  get walkers() { return this.seenNow.map((p) => ({ x: p.x, y: p.y, inside: p.b >= 0, moving: p.moving })); }
  /** The camera's flashes now: from where, which way (radians), and how strong (1 — just gone off). */
  flashes(now: number): { x: number; y: number; b: number; f: number; a: number; k: number }[] {
    return this.seenNow.flatMap((p) => {
      const k = p.job?.act === 'photo' ? lit(now - p.job.t0) : 0, d = Math.hypot(p.dx, p.dy) || 1;
      return k ? [{ x: p.x + (p.dx / d) * 0.4, y: p.y + (p.dy / d) * 0.4, b: p.b, f: p.f, a: Math.atan2(p.dy, p.dx), k }] : [];
    });
  }

  private tool(g: Ctx, px: number, py: number, p: (typeof this.seenNow)[number], now: number) {
    const d = Math.hypot(p.dx, p.dy) || 1, ux = p.dx / d, uy = p.dy / d;
    const r = (c: string, a: number, s: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(px + ux * a - uy * s - w / 2), Math.round(py + uy * a + ux * s - h / 2), w, h); };
    const t = p.job ? now - p.job.t0 : 0;
    switch (p.job?.act) {
      case 'photo':
        r('#16161c', 5, 0, 4, 4); r('#5a6a7a', 6, 0, 2, 2);
        // The bulb; the light it throws falls as light does (main.ts).
        if (lit(t) > 0.5) r('#ffffff', 7, 0, 2, 3);
        break;
      case 'dust': {
        // The brush to and fro, the powder it leaves.
        const s = Math.round(Math.sin(t * 5) * 2);
        for (let i = 0; i < Math.min(9, t / 6); i++) r('rgba(214,220,230,.75)', 7 + ((i * 5) % 4), ((i * 7) % 9) - 4, 1, 1);
        r('#2a2a30', 5, s, 2, 2); r('#d8c8a0', 7, s, 2, 2);
        break;
      }
      case 'mark': r('#f0c820', 6, 0, 3, 3); break;
      case 'bag': r('#8a6438', 6, 0, 6, 6); r('#c09a62', 6, 0, 4, 4); if (t > 60) r('#c83228', 6, 0, 4, 1); break;
      case 'pack': r('#e4e8ec', 6, Math.round(Math.sin(t * 2) * 2), 2, 2); break;
      case 'hand': r('#c09a62', 6, 0, 4, 4); break;
      // On his way: the case of bags at his side.
      default: if (p.n === 2) { r('#4a525c', 0, 5, 5, 4); r('#aab4be', 0, 5, 3, 2); }
    }
  }

  /** The floor it was on; `b` −1: the street. */
  isScene(b: number, f: number) { const { k } = this.ui; return b < 0 ? !!(k.street || lieOf(k)) : k.lost ? false : !k.street && b === k.b.id && f === k.unit.floor; }
  /** On a floor in sight: the body in its bag, where it lay or on the table. */
  drawFloor(g: Ctx, vx: number, vy: number, b: number, f: number) {
    const { k, police } = this.ui;
    if (this.laid && b === police.id) { const t = table(police); if (t && t.f === f) sheet(g, t.x * T - vx, t.y * T - vy); }
    if (!this.body || !this.isScene(b, f)) return;
    if (this.wrapped && !this.body.taken && (!k.moved || b < 0)) bag(g, !lieOf(k) && (k.body.side === 'N' || k.body.side === 'S'), this.body.x * T - vx, this.body.y * T - vy);
  }
  /** Cards by the evidence: over the blood, on the side away from the body. */
  drawCards(g: Ctx, vx: number, vy: number, b: number, f: number) {
    const { k } = this.ui, { body } = this;
    if (!body || !this.isScene(b, f)) return;
    for (const c of k.clues) {
      if (k.moved && (c.b < 0) !== (b < 0)) continue;
      const n = this.ui.cardNo(c), left = c.x < body.x && Math.hypot(c.x - body.x, c.y - body.y) < 2;
      if (n) card(g, Math.round(c.x * T - vx) + (left ? -9 : 4), Math.round(c.y * T - vy) - 7, n);
    }
  }
}

const same = (a: { b: number; f: number; x: number; y: number }, c: { b: number; f: number; x: number; y: number }) => a.b === c.b && a.f === c.f && Math.hypot(a.x - c.x, a.y - c.y) < 4;
/** How strong the flash is so long into the work: at once whole, then dying away; 0 — none. */
const lit = (t: number) => (t > SHOT / 2 && t % SHOT < FLASH ? (1 - (t % SHOT) / FLASH) ** 0.7 : 0);

/** A numbered card stood by a piece of evidence. */
const DIGIT = [['010', '110', '010', '010', '111'], ['110', '001', '010', '100', '111'], ['110', '001', '010', '001', '110'], ['101', '101', '111', '001', '001']];
function card(g: Ctx, x: number, y: number, n: number) {
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, y + 7, 6, 2);
  g.fillStyle = '#7a5a10'; g.fillRect(x, y, 6, 8);
  g.fillStyle = '#f0c820'; g.fillRect(x, y, 5, 7);
  g.fillStyle = '#181410';
  DIGIT[n - 1]?.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') g.fillRect(x + 1 + i, y + 1 + j, 1, 1); }));
}
/** The body in its bag, its middle at (x, y). */
function bag(g: Ctx, tall: boolean, x: number, y: number) {
  const r = (c: string, a: number, s: number, w: number, h: number) => { g.fillStyle = c; if (tall) g.fillRect(Math.round(x) + s, Math.round(y) + a, h, w); else g.fillRect(Math.round(x) + a, Math.round(y) + s, w, h); };
  r('rgba(0,0,0,.35)', -10, -3, 22, 8);
  r('#1c1e26', -11, -3, 22, 7); r('#2c303c', -10, -4, 20, 7); r('#3e4454', -9, -3, 18, 1); r('#8a90a0', -8, -1, 16, 1);
}
/** Under a sheet on the examination table. */
function sheet(g: Ctx, x: number, y: number) {
  const r = (c: string, a: number, s: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x) + a, Math.round(y) + s, w, h); };
  r('#aeb8c2', -11, -6, 22, 11); r('#dfe5ea', -11, -7, 22, 11); r('#f2f5f7', -8, -4, 14, 4); r('#c4cdd6', -5, 1, 13, 1); r('#f7f9fa', 5, -4, 5, 5); r('#c4cdd6', 4, -5, 1, 7);
}
/** Between the two who carry it; one of them out of sight (through a door, on the stairs): by the other. */
function stretcher(g: Ctx, a: { x: number; y: number; dx: number; dy: number } | undefined, b: { x: number; y: number; dx: number; dy: number } | undefined, vx: number, vy: number) {
  const p = (a ?? b)!, n = Math.hypot(p.dx, p.dy) || 1, off = a ? -0.85 : 0.85;
  const both = a && b && Math.hypot(a.x - b.x, a.y - b.y) < 3;
  const x = both ? (a.x + b.x) / 2 : p.x + (p.dx / n) * off, y = both ? (a.y + b.y) / 2 : p.y + (p.dy / n) * off;
  const tall = both ? Math.abs(a.y - b.y) > Math.abs(a.x - b.x) : Math.abs(p.dy) > Math.abs(p.dx), X = Math.round(x * T - vx), Y = Math.round(y * T - vy);
  g.fillStyle = '#9aa4ae';
  for (const s of [-5, 5]) if (tall) g.fillRect(X + s, Y - 13, 1, 26); else g.fillRect(X - 13, Y + s, 26, 1);
  bag(g, tall, X, Y);
}

/** Where a thing waits, in words. */
export function waitsAt(ui: CaseUI, c: Clue): string {
  const p = c.pid === undefined ? null : ui.h.city.people[c.pid];
  return cap(p && p.home !== null && c.wait?.b === ui.h.city.units[p.home].b ? homeAddress(ui.h.city, ui.h.city.units[p.home]) : c.wait && c.wait.b >= 0 ? ui.h.city.buildings[c.wait.b].address : 'на улице');
}

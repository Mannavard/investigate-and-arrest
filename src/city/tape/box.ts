/**
 * The recordings the detective has and what he has found on them. The city's own (one over every crossing) come all
 * together from the dispatcher; the one by a street door is asked for at that door, and only the trail leads there. They
 * run from eight in the evening till he came to the scene. Whoever is sent to the notes gets a line of his own there:
 * where he was seen and when.
 */
import type { CaseUI, Host } from '../caseui';
import { feeds, pairOf } from '../held';
import { TILL, same } from '../lost';
import type { Job } from '../engine/chores';
import { T0, faceAt, type Building, type Person } from '../gen';
import { cap, he, hhmm } from '../words';
import { blindOf, callAt, nearKilling, sledOf } from '../moved';
import { describe } from '../../render/faceGen';
import type { Tag } from '../case';
import { eyes, headOf, passes, type Eye, type Pass } from './passes';
import { makeViewer, type Viewer } from './viewer';
import { loaded } from '../loot';

/** `cam`: its number among the eyes; `t`: the moment he is shown at. */
export interface Hit { cam: number; t: number }
/** One who was taken: his face, or only his back. `state`: not sorted yet, in the notes, put aside. */
export interface Sub { key: string; p: Person; face: boolean; hits: Hit[]; state: 'new' | 'note' | 'out'; /** He was followed from camera to camera. */ way?: boolean; /** The house he was seen to go into, or had come out of: the last one that is not the scene. */ home?: number }
export interface TapesSave {
  town: boolean; doors: number[]; opened: number[]; leads: number[]; goal: number | null;
  subs: { p: number; face: boolean; state: Sub['state']; way?: boolean; home?: number; hits: [number, number][] }[];
}
/** What an upgrade does by itself: takes the faces, leads from camera to camera, has the doors' recordings. */
export type Skill = 'auto' | 'trace' | 'doors';

export class Tapes {
  /** The city's recordings are his. */
  town = false;
  /** Houses whose door's recording he has. */
  readonly doors = new Set<number>();
  /** Doors that may have whoever he follows. */
  leads: number[] = [];
  readonly subs = new Map<string, Sub>();
  readonly opened = new Set<number>();
  /** Whom he follows. */
  goal: Person | null = null;
  readonly t0 = T0;
  readonly t1: number;
  private all: Eye[] | null = null;
  private job: ReturnType<typeof passes> | null = null;
  private by: ((i: number) => Pass[]) | null = null;
  private view: Viewer | null = null;

  constructor(private ui: CaseUI, private h: Host) { this.t1 = ui.k.lost ? TILL : ui.k.call + 20 * 60; }
  /** The town that is on them: tonight's, or as it was on the evening one was last seen. Whoever is found on them is one of its people. */
  get city() { return this.ui.k.lost?.then ?? this.h.city; }

  get eyes(): Eye[] { return (this.all ??= eyes(this.city, this.ui.k.lost ? -1 : blindOf(this.ui.k))); }

  // ---- who passed ----

  get ready() { return !!this.by; }
  private step(): boolean {
    if (this.by) return true;
    const r = (this.job ??= passes(this.city, this.eyes, this.t0, this.t1)).next();
    if (r.done) { this.by = r.value; this.job = null; this.settle(); }
    return !!this.by;
  }
  /** Gone through while he walks about: by the time he asks, it is there. */
  *prepare(): Job { while (!this.step()) yield; }
  /** He is waiting for it. */
  pump(ms: number) { const t = performance.now() + ms; while (!this.step() && performance.now() < t); }
  passed(i: number): Pass[] { while (!this.step()); return this.by!(i); }
  passOf(p: Person, q: Hit): Pass | null { return this.passed(q.cam).find((r) => r.p === p && q.t >= r.a - 2 && q.t <= r.b + 2) ?? null; }

  // ---- which of them he has ----

  has(i: number) { const e = this.eyes[i]; return e.cross ? this.town : this.doors.has(e.b) || (this.town && this.ui.skill('doors')); }
  get any() { return this.town || this.doors.size > 0; }
  /** There is a reason to ask the dispatcher for them. */
  get wanted() { return !this.town && !this.ui.closed && this.ui.looked; }
  take() { this.town = true; this.ui.fresh.add('cams'); }
  /** The recording from a house's street door; `false`: there is none, the scene's own is broken. */
  fetch(b: Building): boolean {
    const i = this.eyes.findIndex((e) => e.b === b.id);
    if (i < 0) return false;
    this.doors.add(b.id);
    this.leads = this.leads.filter((x) => x !== b.id);
    this.ui.fresh.add('cams');
    return true;
  }
  /** The camera over the crossing nearest to the scene. */
  get nearest() {
    const at = callAt(this.ui.k), far = (e: Eye) => Math.hypot(e.x - at.x, e.y - at.y);
    return this.eyes.reduce((m, e, i) => (e.cross && far(e) < far(this.eyes[m]) ? i : m), 0);
  }

  /** The hours his neighbours named, and what each says of it. */
  get hours(): { t: number; text: string }[] {
    const out = new Map<number, string>();
    for (const n of this.ui.notes) {
      const m = /^talk:(\d+):saw:/.exec(n.key ?? '');
      if (!m || !this.ui.k.heard.has(+m[1])) continue;
      for (const s of n.text.slice(n.text.indexOf(' — ') + 3).match(/[^.!?]+[.!?]»?\.?/g) ?? []) {
        const q = /(\d{1,2}):(\d\d)/.exec(s), t = q && +q[1] * 3600 + +q[2] * 60;
        if (t && t >= this.t0 && t <= this.t1 && !out.has(t)) out.set(t, `${n.src}: «${s.trim().replace(/\.$/, '')}»`);
      }
    }
    return [...out].map(([t, text]) => ({ t, text }));
  }

  // ---- the viewer ----

  get up() { return !!this.view?.up; }
  open(at?: { cam: number; t?: number }) {
    if (!this.any || !this.h.booth) return;
    this.view ??= makeViewer(this, this.ui, this.h, this.h.booth);
    this.view.open(at);
  }
  /** At a door: its recording at once, if somebody is being followed. */
  openDoor(b: Building) { this.open({ cam: this.eyes.findIndex((e) => e.b === b.id) }); }
  frame(dt: number) { this.view!.frame(dt); }
  key(e: KeyboardEvent, down: boolean) { this.view!.key(e, down); }

  // ---- what has been found ----

  subOf(p: Person) { return this.subs.get(`${p.id}`) ?? this.subs.get(`b${p.id}`) ?? null; }
  /** Whose name goes with the face: he gave it himself, or somebody knew him in the picture. */
  named(p: Person) { if (this.ui.k.lost && !same(this.h.city, p)) return false; return p.id === this.ui.k.victim.id ? this.ui.identified : this.ui.introduced(p) || this.ui.notes.some((n) => n.key.startsWith('talk:') && n.key.includes(`:photo:${p.id}:`) && !!n.who?.includes(p.id)); }
  get noted() { return [...this.subs.values()].filter((s) => s.state === 'note'); }
  /** Whom he followed and wrote down, last. */
  get followed(): Sub | null { const w = this.noted.filter((s) => s.way && s.face); return w.find((s) => s.p === this.goal) ?? w[w.length - 1] ?? null; }
  houseOf(s: Sub): Building | null { return s.home === undefined ? null : this.h.city.buildings[s.home]; }
  private housed(s: Sub) {
    for (const q of s.hits) { const r = this.passOf(s.p, q); for (const b of [r?.from, r?.into]) if (b !== null && b !== undefined && b !== this.ui.k.b.id) s.home = b; if (r && r.from === this.ui.k.b.id && sledOf(this.ui.k, s.p, r.t)) this.ui.trace.sawDoor(); }
  }

  /** What is written of him: how he looks, and where he was seen, in the order of the clock. */
  private words(s: Sub): string {
    const { p } = s, who = this.named(p) ? p.name : s.face ? cap(describe(faceAt(p, s.hits[0].t))[0]) : 'Лица не видно';
    const sled = (t: number) => { const w = sledOf(this.ui.k, p, t); return w === 'full' ? ' с гружёными санками' : w ? ' с пустыми санками' : ''; };
    const all = s.hits.map((q) => {
      const r = this.passOf(p, q), b = (n: number) => this.h.city.buildings[n].address;
      const act = r?.into != null ? `${he(p, 'вошёл', 'вошла')}, ${b(r.into)}` : r?.from != null ? `${he(p, 'вышел', 'вышла')}, ${b(r.from)}` : this.eyes[q.cam].short;
      return { text: `${hhmm(q.t)} ${act}${pairOf(this.ui.k, p, q.t) ? ` не ${he(p, 'один', 'одна')}` : ''}${feeds(this.ui.k, p, q.t) ? ' с пакетом' : loaded(this.ui.k, p, q.t) ? ' с сумкой' : ''}${sled(q.t)}`, keep: r?.into != null || r?.from != null || this.nearScene(q) || !!sledOf(this.ui.k, p, q.t) || ((!!this.ui.k.lost?.dead || !!this.ui.k.lost?.held) && loaded(this.ui.k, p, q.t)) };
    });
    // A long way is told by what matters of it: the doors and what is near the scene.
    const list = all.filter((x, i) => x.text !== all[i - 1]?.text && (all.length <= 6 || x.keep));
    return `${who}, ${p.coatName}, ${headOf(p)}. ${(list.length ? list : all.slice(0, 6)).map((x) => x.text).join('; ')}.`;
  }
  /** Seen near the scene about the time of the killing. */
  private nearScene(q: Hit) {
    const { k } = this.ui, e = this.eyes[q.cam];
    return nearKilling(k, e, q.t);
  }
  private tags(s: Sub): Tag[] {
    // Of a town that is two nights gone: only the bag that is not his, or the sled.
    if (this.ui.k.lost?.held) return (this.ui.hunt.on || this.ui.rescue.saved !== null) && s.p.id === this.ui.k.killer.id && s.hits.some((q) => feeds(this.ui.k, s.p, q.t) || pairOf(this.ui.k, s.p, q.t)) ? [{ cat: 'opp', about: s.p.id }] : [];
    if (this.ui.k.lost) return this.ui.hunt.on && s.p.id === this.ui.k.killer.id && s.hits.some((q) => loaded(this.ui.k, s.p, q.t) || sledOf(this.ui.k, s.p, q.t)) ? [{ cat: 'opp', about: s.p.id }] : [];
    return s.hits.some((q) => this.nearScene(q)) ? [{ cat: 'opp', about: s.p.id }] : [];
  }
  /** The notes say what the recordings now do. */
  settle() {
    const { ui } = this;
    if (!this.by) return;
    for (const s of this.subs.values()) {
      const key = `cam:${s.p.id}`, had = ui.notes.find((n) => n.key === key);
      if (s.state !== 'note') { if (had) ui.notes = ui.notes.filter((n) => n !== had); continue; }
      this.housed(s);
      const text = this.words(s), tags = this.tags(s), who = this.named(s.p) ? [s.p.id] : [];
      if (had) Object.assign(had, { text, tags, who, seen: { p: s.p.id, face: s.face } });
      else { const n = ui.note('cam', 'Камеры', text, tags, key); if (n) Object.assign(n, { who, seen: { p: s.p.id, face: s.face } }); }
    }
  }

  // ---- saves ----

  save(): TapesSave {
    return {
      town: this.town, doors: [...this.doors], opened: [...this.opened], leads: this.leads, goal: this.goal?.id ?? null,
      subs: [...this.subs.values()].map((s) => ({ p: s.p.id, face: s.face, state: s.state, way: s.way, home: s.home, hits: s.hits.map((q): [number, number] => [q.cam, q.t]) })),
    };
  }
  load(s: TapesSave | undefined) {
    if (!s) return;
    this.town = s.town; this.leads = s.leads;
    for (const b of s.doors) this.doors.add(b);
    for (const i of s.opened) this.opened.add(i);
    const P = this.city.people;
    this.goal = s.goal === null ? null : P[s.goal];
    for (const q of s.subs) { const key = q.face ? `${q.p}` : `b${q.p}`; this.subs.set(key, { key, p: P[q.p], face: q.face, state: q.state, way: q.way, home: q.home, hits: q.hits.map(([cam, t]) => ({ cam, t })) }); }
  }
}
